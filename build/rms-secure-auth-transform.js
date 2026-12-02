const secureLogin = `const normalizedLogin = normalizeInternalLogin(rawLogin)
      const isInternalLogin = !rawLogin.includes('@') || /@(rms|nms)\\.local\\.az$/i.test(rawLogin) || /@rms\\.internal$/i.test(rawLogin)
      if (isInternalLogin) {
        const { data: secureAuth, error: secureAuthError } = await supabase.functions.invoke('rms-internal-auth', { body: { login: normalizedLogin, password: rawPassword } })
        if (secureAuthError || !secureAuth?.session || !secureAuth?.internal_user) {
          stopProgress()
          const payload = secureAuthError?.context?.json ? await secureAuthError.context.json().catch(()=>null) : secureAuth
          if (payload?.code==='login_locked') return setError('Слишком много неверных попыток. Вход заблокирован на '+rmsFormatLockTime((Number(payload.retry_after_seconds)||1)*1000)+'.')
          if (payload?.code==='invalid_credentials' && Number.isInteger(payload.attempts_remaining) && payload.attempts_remaining>=0 && payload.attempts_remaining<5)
            return setError(t('login_error')+'. Осталось попыток: '+payload.attempts_remaining)
          return setError(payload?.error || t('login_error'))
        }
        const safeInternalUser = secureAuth.internal_user
        const loginName = safeInternalUser.login || normalizedLogin
        writeJsonStorage(RMS_INTERNAL_USERS_KEY, { [loginName]: safeInternalUser })
        writeJsonStorage(RMS_INTERNAL_PERMISSIONS_KEY, { [safeInternalUser.id]: secureAuth.permissions || {} })
        const nextInternalSession = { rms_internal: true, access_token: secureAuth.session.access_token, user: { id: safeInternalUser.id || \`rms-\${loginName}\`, email: \`\${loginName}@rms.internal\`, login_name: loginName } }
        setInternalSessionStorage(nextInternalSession)
        const { error: sessionError } = await supabase.auth.setSession({ access_token: secureAuth.session.access_token, refresh_token: secureAuth.session.refresh_token })
        if (sessionError) {
          setInternalSessionStorage(null)
          stopProgress()
          return setError('Не удалось создать защищённую сессию')
        }
        await rmsClearSharedLoginGuard(rawLogin)
        window.dispatchEvent(new Event('rms-user-settings-updated'))
        stopProgress()
        onSignedIn?.(nextInternalSession)
        return
      }

      `

const pagedRead = `async function fetchSupplierPurchasesFullRowsViaRpc(assertCurrent = () => {}) {
    const pageSize = 500
    const fetchPage = async (offset) => {
      let lastError = null
      for (let attempt = 0; attempt < 2; attempt += 1) {
        assertCurrent()
        const { data, error } = await supabase.rpc('rms_supplier_purchases_page_secure', { p_limit: pageSize, p_offset: offset })
        assertCurrent()
        if (!error) return data
        lastError = error
      }
      throw lastError || new Error('Не удалось загрузить страницу поступлений')
    }

    const firstPayload = await fetchPage(0)
    const firstRows = normalizeSupplierPurchasesFullPayload(firstPayload)
    const totalCount = Number(firstPayload?.total_count)
    if (Number.isFinite(totalCount) && totalCount >= 0) {
      const offsets = []
      for (let offset = pageSize; offset < totalCount; offset += pageSize) offsets.push(offset)
      const remainingPayloads = await Promise.all(offsets.map(offset => fetchPage(offset)))
      const allRows = [firstRows, ...remainingPayloads.map(normalizeSupplierPurchasesFullPayload)].flat()
      if (allRows.length < totalCount) throw new Error(\`Загружено \${allRows.length} из \${totalCount} поступлений\`)
      return allRows.slice(0, totalCount)
    }

    let offset = firstRows.length
    let allRows = firstRows
    while (firstRows.length === pageSize) {
      const payload = await fetchPage(offset)
      const batch = normalizeSupplierPurchasesFullPayload(payload)
      allRows = allRows.concat(batch)
      if (batch.length < pageSize) break
      offset += batch.length
    }
    return allRows
  }`

const verifiedAuthBootstrap = `const bootAuth = async () => {
      try {
        await hydrateRmsInternalAuthFromCloud()
        const storedInternal = getInternalSessionStorage()
        const { data, error: sessionError } = await supabase.auth.getSession()
        if (sessionError) throw sessionError

        const authSession = data?.session || null
        const recoveredInternal = recoverInternalSessionFromAuth(authSession)
        if (storedInternal?.rms_internal && !recoveredInternal) setInternalSessionStorage(null)
        if (recoveredInternal) setInternalSessionStorage(recoveredInternal)
        if (mounted) setSession(recoveredInternal || authSession || null)
      } catch (_authError) {
        if (getInternalSessionStorage()?.rms_internal) setInternalSessionStorage(null)
        if (mounted) setSession(null)
      } finally {
        if (mounted) setLoading(false)
      }
    }

`

const verifiedAuthStateChange = `    const { data: sub } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      const recoveredInternal = recoverInternalSessionFromAuth(nextSession)
      if (recoveredInternal) {
        setInternalSessionStorage(recoveredInternal)
        if (mounted) setSession(recoveredInternal)
        return
      }
      if (getInternalSessionStorage()?.rms_internal) setInternalSessionStorage(null)
      if (mounted) setSession(nextSession || null)
    })
`

const verifiedPasswordChange = `  async function changeUserPassword(userId, loginName) {
    setMsg('')
    setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'loading', text: 'Сохранение...' } }))
    const password = String(passwordEdits[userId] || '').trim()
    if (!password || password.length < 6) {
      setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'error', text: 'Пароль должен быть минимум 6 символов' } }))
      return setMsg('Пароль должен быть минимум 6 символов')
    }

    const cloudUsers = await readRmsAppSetting(RMS_INTERNAL_USERS_SETTING, null)
    const internalUsers = (cloudUsers && typeof cloudUsers === 'object' && !Array.isArray(cloudUsers))
      ? { ...cloudUsers }
      : { ...getInternalUsers() }
    const localLogin = Object.keys(internalUsers).find(k => internalUsers[k]?.id === userId || k === normalizeInternalLogin(loginName))
    if (localLogin) {
      if (String(internalUsers[localLogin]?.password || '') === password) {
        setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'error', text: 'Введите новый пароль, отличный от текущего' } }))
        return setMsg('Новый пароль совпадает с текущим и не был изменён')
      }
      internalUsers[localLogin] = { ...internalUsers[localLogin], password }
      try { await persistInternalUsersShared(internalUsers) } catch (e) {
        setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'error', text: \`Ошибка облачного сохранения: \${e.message}\` } }))
        return setMsg(\`Не удалось сохранить пароль в облаке: \${e.message}\`)
      }

      const verifiedUsers = await readRmsAppSetting(RMS_INTERNAL_USERS_SETTING, null)
      const verifiedPassword = verifiedUsers && typeof verifiedUsers === 'object'
        ? String(verifiedUsers[localLogin]?.password || '')
        : ''
      if (verifiedPassword !== password) {
        setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'error', text: 'Сервер не подтвердил изменение пароля' } }))
        return setMsg('Пароль не изменён: сервер не подтвердил новое значение')
      }

      const { data: syncedAuth, error: syncedAuthError } = await supabase.functions.invoke('rms-internal-auth', {
        body: { login: localLogin, password }
      })
      if (syncedAuthError || !syncedAuth?.session || syncedAuth?.internal_user?.id !== userId) {
        setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'error', text: 'Пароль сохранён, но защищённый вход не синхронизирован' } }))
        return setMsg(syncedAuth?.error || syncedAuthError?.message || 'Не удалось синхронизировать защищённый вход')
      }

      setPasswordEdits(p => ({ ...p, [userId]: '' }))
      setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'success', text: 'Пароль изменён и применён' } }))
      setMsg(\`Пароль пользователя \${localLogin} изменён\`)
      window.dispatchEvent(new Event('rms-user-settings-updated'))
      await load()
      return
    }

    setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'error', text: 'Для admin пароль меняется через Supabase Auth' } }))
    setMsg('Пароль можно менять только у внутренних RMS-пользователей. Для admin используйте Supabase Auth.')
  }

  async function syncUserAuth(userId, loginName) {
    const login = normalizeInternalLogin(loginName)
    setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'loading', text: 'Синхронизация входа...' } }))
    const cloudUsers = await readRmsAppSetting(RMS_INTERNAL_USERS_SETTING, null)
    const internalUser = cloudUsers && typeof cloudUsers === 'object' ? cloudUsers[login] : null
    const password = String(internalUser?.password || '')
    if (!internalUser?.id || !password) {
      setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'error', text: 'Не найдены данные для синхронизации входа' } }))
      return
    }
    const { data, error } = await supabase.functions.invoke('rms-internal-auth', { body: { login, password } })
    if (error || !data?.session || data?.internal_user?.id !== userId) {
      setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'error', text: data?.error || error?.message || 'Синхронизация входа не выполнена' } }))
      return
    }
    setPasswordStatuses(prev => ({ ...prev, [userId]: { type: 'success', text: 'Защищённый вход синхронизирован' } }))
  }

`

function replaceRange(source, startMarker, endMarker, replacement) {
  const start = source.indexOf(startMarker)
  const end = source.indexOf(endMarker, start)
  if (start < 0 || end < 0) throw new Error(`RMS secure build marker missing: ${startMarker}`)
  return source.slice(0, start) + replacement + source.slice(end)
}

export function rmsSecureAuthTransform(source) {
  if (source.includes("supabase.functions.invoke('rms-internal-auth'")) return source
  let result = source.replace(
    "const RMS_SOURCE_VERSION = 'main_v404_start_page_tech_card_form_fix'",
    "const RMS_SOURCE_VERSION = 'main_v408_internal_login_dom_value_fix'"
  )
  result = result.replace(
    "const rawLogin = String(login || '').trim()",
    "const rawLogin = String(document.querySelector('input[autocomplete=\"username\"]')?.value || login || '').trim()"
  )
  result = result.replace(
    "const rawPassword = String(password || '')",
    "const rawPassword = String(document.querySelector('input[autocomplete=\"current-password\"]')?.value || password || '').trim()"
  )
  result = result.replace(
    'const loginGuard = emailLogin ? {locked:false} : await rmsGetSharedLoginGuardState(rawLogin)',
    "const loginGuard = { locked: false }"
  )
  result = replaceRange(result, 'const normalizedLogin = normalizeInternalLogin(rawLogin)', '    } catch (e) {', secureLogin)
  result = result.replace(
    "const { data, error } = await supabase.rpc('rms_suppliers_workspace')",
    `const storedInternal = getInternalSessionStorage()
  if (storedInternal?.rms_internal) {
    const { data: authData } = await supabase.auth.getSession()
    const verifiedInternal = recoverInternalSessionFromAuth(authData?.session)
    if (!verifiedInternal) {
      setInternalSessionStorage(null)
      return { data: null, error: new Error('Защищённая сессия истекла. Войдите снова.') }
    }
    setInternalSessionStorage(verifiedInternal)
  }
  const rpcName = getInternalSessionStorage()?.rms_internal ? 'rms_suppliers_workspace_secure' : 'rms_suppliers_workspace'
  const { data, error } = await supabase.rpc(rpcName)`
  )
  result = replaceRange(result, 'const bootAuth = async () => {', '    bootAuth()', verifiedAuthBootstrap)
  result = replaceRange(result, '    const { data: sub } = supabase.auth.onAuthStateChange', '    return () => {', verifiedAuthStateChange)
  result = replaceRange(result, 'async function fetchSupplierPurchasesFullRowsViaRpc(assertCurrent = () => {}) {', 'async function fetchAllSupplierPurchasesRows', `${pagedRead}\n\n  `)
  result = replaceRange(result, '  async function changeUserPassword(userId, loginName) {', '  async function resetUserLoginLock', verifiedPasswordChange)
  return result
}
