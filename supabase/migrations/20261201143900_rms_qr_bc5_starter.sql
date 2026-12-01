begin;

-- Start with an independent, unpublished copy. No live branch catalogue is modified.
create function public.rms_extra_qr_create_from_bc5(p_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v uuid;
begin
  v:=public.rms_extra_qr_name(null,p_name);
  perform public.rms_extra_qr_save(v,0,$starter$
{
  "items": {
    "ca0ef777-6c91-592c-81bd-87f5b4fb63ab": {
      "kind": "new",
      "category": "cat:b526b195-cabd-5a82-860a-c169874d1b22",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/13769a5469cac890a6ef34bfa7a0f663e7c76902fbfe23cc39657eadb0bdbbfd.jpg",
      "price_cents": 1120,
      "copy": {
        "names": {
          "ru": "Сырники",
          "az": "Sirnik",
          "en": "Syrniki"
        },
        "descriptions": {
          "ru": "Творожные сырники, крем-чиз, сезонные ягоды, ягодный соус, фисташки",
          "az": "Kəsmikli sırniklər, krem pendir, giləmeyvə, giləmeyvə sousu, fıstıq",
          "en": "Cottage cheese syrniki, cream cheese, berries, berry sauce, pistachios"
        }
      }
    },
    "ac92b28d-be40-5ea0-8fb7-eefdb310218e": {
      "kind": "new",
      "category": "cat:b526b195-cabd-5a82-860a-c169874d1b22",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/7543ff7f123a275530f3a532ff18f89e63bf8b6e692e2d3ed98eea8727504711.jpg",
      "price_cents": 1190,
      "copy": {
        "names": {
          "ru": "Бейгл с Лососем",
          "az": "Beyql Qızılbalıq ilə",
          "en": "Bagel with Salmon"
        },
        "descriptions": {
          "ru": "Бейгл, лосось, крем-чиз, пармезан",
          "az": "Beyql, qızılbalıq, krem ​​pendir, parmezan",
          "en": "Bagel, salmon, cream cheese, parmesan"
        }
      }
    },
    "b45ff22d-3ddd-53d8-8a3c-e0f1bf70e568": {
      "kind": "new",
      "category": "cat:b526b195-cabd-5a82-860a-c169874d1b22",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/7577c70d012b1c79da444679a0ac3c6511ad4d73ef7c78ee674a86e2e397181a.jpg",
      "price_cents": 890,
      "copy": {
        "names": {
          "ru": "Панкейки с Нутеллой и Маршмэллоу",
          "az": "Pankeyk Nutella və Marshmallow ilə",
          "en": "Pancakes Nutella Marshmallow"
        },
        "descriptions": {
          "ru": "Ванильные панкейки, нутелла, кленовый сироп, маршмэллоу",
          "az": "Vanilli pankeyklər, Nutella, ağcaqayın siropu, marşmellou",
          "en": "Vanilla pancakes, Nutella, maple syrup, marshmallows"
        }
      }
    },
    "4ae2b1d6-8719-585b-8d02-3ab588f1eb87": {
      "kind": "new",
      "category": "cat:d5240e91-0a82-5d23-8354-e08588b43608",
      "image": "/menu/mozzarella-cheese-balls-torn-v1.webp",
      "price_cents": 1090,
      "copy": {
        "names": {
          "ru": "Сырные шарики",
          "az": "Pendir Toplari",
          "en": "Cheese Balls"
        },
        "descriptions": {
          "ru": "Сыр моцарелла, соус тартар",
          "az": "Motsarella pendiri, tartar sousu",
          "en": "Mozzarella cheese, tartar sauce"
        }
      }
    },
    "5d8decdb-36f6-5e41-80c2-2fb45034bbec": {
      "kind": "new",
      "category": "cat:d5240e91-0a82-5d23-8354-e08588b43608",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/35dec0fb9bf4379a8da03dadfc29132e5526843e237cd94aad2fc76bb0c5d759.jpg",
      "price_cents": 990,
      "copy": {
        "names": {
          "ru": "Хумус Янкиз",
          "az": "Yankis Humus",
          "en": "Yankees Hummus"
        },
        "descriptions": {
          "ru": "Нутовый мусс, пита, фисташки, копчёная паприка, цедра лимона, оливковое масло",
          "az": "Noxud əzməsi, pita, fıstıq, paprika, limon qabığı, zeytun yağı",
          "en": "Pea mousse, pita, pistachios, smoked paprika, olive oil"
        }
      }
    },
    "560c72d0-e008-5f46-8538-6c666efdca58": {
      "kind": "new",
      "category": "cat:971a0e77-d11d-536b-85bf-0081bc67f4a1",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/9cd3d356409ce5749b44c0679eead49a2d022302dccefe1d3ce9ef337d870a8e.jpg",
      "price_cents": 1420,
      "copy": {
        "names": {
          "ru": "Вильямс Бургер",
          "az": "Vilyams Burger",
          "en": "WILLIAMS BURGER"
        },
        "descriptions": {
          "ru": "Котлета из мраморной говядины, чеддер, айсберг, красный лук, томаты, соус от шефа, маринованные огурцы, картофель фри, медово-горчичный соус, кетчуп",
          "az": "Mal əti kotleti, çedder pendiri, aysberq, qırmızı soğan, tomat, şefdən xüsusi sous, turşu xiyar, kar...",
          "en": "Beef cutlet, cheddar, iceberg, red onion, tomatoes, chef sauce, pickles, fries, honey mustard, ketchup"
        }
      }
    },
    "06db2474-a2e0-5944-814f-b6cfa358f8e0": {
      "kind": "new",
      "category": "cat:971a0e77-d11d-536b-85bf-0081bc67f4a1",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/b4196ad8913ef4f6323724582b1b9a9ca595698c0aec8ce99aecece358251856.jpg",
      "price_cents": 3090,
      "copy": {
        "names": {
          "ru": "Трамп Стейк",
          "az": "Trump Steyk",
          "en": "Trump Steak"
        },
        "descriptions": {
          "ru": "Рибай 250-260 гр, овощи на гриле, барбекю соус, тар-тар соус",
          "az": "Ribay 250-260 gr, tərəvəzlər, BBQ sousu, tartar sousu",
          "en": "Ribeye 250-260 gr, grilled vegetables, barbecue sauce, tartar sauce"
        }
      }
    },
    "e25a7228-2fa7-5f43-8279-9689d663b4e7": {
      "kind": "new",
      "category": "cat:d546f1e6-c554-5444-8016-76895356a34d",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/a943c1a75e2c6fcdb3e95e93a24ad95d8cec3dce275abaf6273eb618078c6410.jpg",
      "price_cents": 1690,
      "copy": {
        "names": {
          "ru": "Монро Брауни",
          "az": "Monro Brauni",
          "en": "Monroe Brownie"
        },
        "descriptions": {
          "ru": "Бельгийский шоколадный брауни, мороженое, шоколадная крошка, съедобное серебро/золото",
          "az": "Belçika şokoladlı keksi, dondurma, şokolad xırdalanması, yeməli gümüş/qızıl",
          "en": "Belgian chocolate brownie, ice cream, chocolate crumble, edible silver/gold"
        }
      }
    },
    "a237f4c8-9e52-569e-8af2-9857fadb1b57": {
      "kind": "new",
      "category": "cat:d546f1e6-c554-5444-8016-76895356a34d",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/e3ef8026c28e612e65ee490a3996da8135c8b4b58109ff53484893c4353e0cd4.jpg",
      "price_cents": 1120,
      "copy": {
        "names": {
          "ru": "Тоффи Чизкейк",
          "az": "Toffi Çizkeyk",
          "en": "Toffee Cheesecake"
        },
        "descriptions": {
          "ru": "Чизкейк, тоффи, мороженое, крамбл",
          "az": "Çizkeyk, şirniyyat, dondurma, krambl",
          "en": "Cheesecake, toffee, ice cream, crumble"
        }
      }
    },
    "f97ea3ce-a499-5304-8ae0-5398751b340b": {
      "kind": "new",
      "category": "cat:aea7be88-3668-5959-87ae-a44e0ec9d93a",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/75c6cdcb7f32e50ebcb4f4adc530e6e321531c360705d42d4059aa3e26cedd03.jpg",
      "price_cents": 400,
      "copy": {
        "names": {
          "ru": "Эспрессо",
          "az": "Espresso",
          "en": "Espresso"
        },
        "descriptions": {
          "ru": "Насыщенный чёрный кофе с тонкой крема.",
          "az": "Nazik krema qatlı, dolğun dadlı qara qəhvə.",
          "en": "Rich black coffee with a fine layer of crema."
        }
      }
    },
    "8ded2b08-e4d9-52b0-8cd7-61034926d500": {
      "kind": "new",
      "category": "cat:aea7be88-3668-5959-87ae-a44e0ec9d93a",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/ed8111cce0f11ebc0c9190dbfadfdf5fad013b7b34c1eb6e75ed6a2d90cd5a56.jpg",
      "price_cents": 650,
      "copy": {
        "names": {
          "ru": "Капучино",
          "az": "Cappuccino",
          "en": "Cappuccino"
        },
        "descriptions": {
          "ru": "Эспрессо, тёплое молоко и пышная молочная пенка.",
          "az": "Espresso, isti süd və qalın süd köpüyü.",
          "en": "Espresso, steamed milk and a generous layer of foam."
        }
      }
    },
    "327f4165-a20d-5647-868c-82c293e7dd99": {
      "kind": "new",
      "category": "cat:aea7be88-3668-5959-87ae-a44e0ec9d93a",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/fc211c0a61f4f8378396eb594d82e5d64abeff88e619810ea635fbbafb9abff0.jpg",
      "price_cents": 690,
      "copy": {
        "names": {
          "ru": "Кофе Латте",
          "az": "Coffee Latte",
          "en": "Coffee Latte"
        },
        "descriptions": {
          "ru": "Эспрессо с тёплым молоком и лёгкой молочной пенкой.",
          "az": "Espresso, isti süd və yüngül süd köpüyü.",
          "en": "Espresso with steamed milk and a light layer of foam."
        }
      }
    },
    "51c84c01-adc8-5ce8-8dc7-530b88c3dfe1": {
      "kind": "new",
      "category": "cat:bd0cec4f-91b9-5b61-8141-e48590bd3cda",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/06c2f6b72ae9bba646c935eebe38c304b524c0602a498beb4c3a4d195d1eff46.webp",
      "price_cents": 700,
      "copy": {
        "names": {
          "ru": "Ананас Розмарин",
          "az": "Ananas & Rozmarin",
          "en": "PINEAPPLE & ROSEMARY"
        },
        "descriptions": {
          "ru": "Ананас, розмарин, лимон, газированная вода",
          "az": "Ananas, rozmarin, limon, qazlı su",
          "en": "Pineapple, rosemary, lemon, sparkling water"
        }
      }
    },
    "6edde159-d558-5a3f-82d1-538bb2fbdf53": {
      "kind": "new",
      "category": "cat:bd0cec4f-91b9-5b61-8141-e48590bd3cda",
      "image": "https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/6122e3a50830a363d9a7bd06121c2e6a6d49107ff2d49712256f795b084fc87f.webp",
      "price_cents": 800,
      "copy": {
        "names": {
          "ru": "Киви Бум",
          "az": "Kivi Boom",
          "en": "KIWI BOOM"
        },
        "descriptions": {
          "ru": "Киви свежий, маракуйя, лимон, ананасовый сок",
          "az": "Kivi, marakuya, limon, ananas şirəsi",
          "en": "Kiwi, passion fruit, lemon, pineapple juice"
        }
      }
    }
  },
  "categories": {
    "cat:b526b195-cabd-5a82-860a-c169874d1b22": {
      "names": {
        "ru": "ЗАВТРАК",
        "az": "SƏHƏR YEMƏKLƏRİ",
        "en": "BREAKFAST"
      }
    },
    "cat:d5240e91-0a82-5d23-8354-e08588b43608": {
      "names": {
        "ru": "ЗАКУСКИ",
        "az": "QƏLYANALTILAR",
        "en": "SNACKS"
      }
    },
    "cat:971a0e77-d11d-536b-85bf-0081bc67f4a1": {
      "names": {
        "ru": "ГОРЯЧИЕ БЛЮДА",
        "az": "İSTİ YEMƏKLƏR",
        "en": "HOT DISHES"
      }
    },
    "cat:d546f1e6-c554-5444-8016-76895356a34d": {
      "names": {
        "ru": "ДЕСЕРТЫ",
        "az": "ŞİRNİYYATLAR",
        "en": "DESSERTS"
      }
    },
    "cat:aea7be88-3668-5959-87ae-a44e0ec9d93a": {
      "names": {
        "ru": "КОФЕ",
        "az": "QƏHVƏ",
        "en": "COFFEE"
      }
    },
    "cat:bd0cec4f-91b9-5b61-8141-e48590bd3cda": {
      "names": {
        "ru": "ЛИМОНАДЫ",
        "az": "LİMONADLAR",
        "en": "LEMONADES"
      }
    }
  },
  "order": {
    "cat:b526b195-cabd-5a82-860a-c169874d1b22": [
      "ca0ef777-6c91-592c-81bd-87f5b4fb63ab",
      "ac92b28d-be40-5ea0-8fb7-eefdb310218e",
      "b45ff22d-3ddd-53d8-8a3c-e0f1bf70e568"
    ],
    "cat:d5240e91-0a82-5d23-8354-e08588b43608": [
      "4ae2b1d6-8719-585b-8d02-3ab588f1eb87",
      "5d8decdb-36f6-5e41-80c2-2fb45034bbec"
    ],
    "cat:971a0e77-d11d-536b-85bf-0081bc67f4a1": [
      "560c72d0-e008-5f46-8538-6c666efdca58",
      "06db2474-a2e0-5944-814f-b6cfa358f8e0"
    ],
    "cat:d546f1e6-c554-5444-8016-76895356a34d": [
      "e25a7228-2fa7-5f43-8279-9689d663b4e7",
      "a237f4c8-9e52-569e-8af2-9857fadb1b57"
    ],
    "cat:aea7be88-3668-5959-87ae-a44e0ec9d93a": [
      "f97ea3ce-a499-5304-8ae0-5398751b340b",
      "8ded2b08-e4d9-52b0-8cd7-61034926d500",
      "327f4165-a20d-5647-868c-82c293e7dd99"
    ],
    "cat:bd0cec4f-91b9-5b61-8141-e48590bd3cda": [
      "51c84c01-adc8-5ce8-8dc7-530b88c3dfe1",
      "6edde159-d558-5a3f-82d1-538bb2fbdf53"
    ]
  },
  "offer": null
}
$starter$::jsonb,false);
  return v;
end
$$;
revoke all on function public.rms_extra_qr_create_from_bc5(text) from public,anon,authenticated;
grant execute on function public.rms_extra_qr_create_from_bc5(text) to authenticated;

-- The branch code and public path remain stable. Merge the display label only.
create function public.rms_qr_branch_menu_name(p_branch text,p_name text)
returns text language plpgsql security definer set search_path='' as $$
declare v_name text:=btrim(p_name);
begin
  if public.rms_security_is_protected_admin() is not true then raise exception 'QR_MENU_FORBIDDEN' using errcode='42501'; end if;
  if p_branch is null or p_branch not in ('BC2','BC4','BC5') then raise exception 'QR_MENU_NOT_FOUND'; end if;
  if v_name is null or length(v_name) not between 1 and 80 or p_name ~ '[[:cntrl:]]' then raise exception 'QR_MENU_NAME_INVALID'; end if;
  insert into public.rms_qr_tables as t(branch_id,table_number,qr_code_url,is_active)
    values (p_branch,'__QR_BRANCH_MENU_V1__',jsonb_build_object('branch_name',v_name)::text,false)
    on conflict (branch_id,table_number) do update
      set qr_code_url=(case when t.qr_code_url is null or btrim(t.qr_code_url)='' then '{}'::jsonb
        when jsonb_typeof(t.qr_code_url::jsonb)='object' then t.qr_code_url::jsonb else '{}'::jsonb end
        || jsonb_build_object('branch_name',v_name))::text;
  return v_name;
end
$$;
revoke all on function public.rms_qr_branch_menu_name(text,text) from public,anon,authenticated;
grant execute on function public.rms_qr_branch_menu_name(text,text) to authenticated;

notify pgrst, 'reload schema';
commit;
