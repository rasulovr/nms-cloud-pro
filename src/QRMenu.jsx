import {navigationKey,readNavigation,writeNavigation} from './rmsNavigationMemory.mjs'
import {QRExtraGuestInfo,QRExtraDishRating,QRDishScore,useQRDishScores} from './QRExtraGuest';
import {qrWifiEscape,qrFeedbackBranches} from './qrExtraInfo.mjs';
import ExtraMenuSource from './ExtraPublishedQR'
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabase";
import { localizeCategory, localizeProduct } from "./qrMenuTranslations";
import { normalizeReferenceText, resolveReferenceMenuProduct } from "./referenceMenuCatalog";
import { branchMenuConfigTable, normalizeCategoryKey, normalizeProduct, prepareNativeQrRows } from "./qrMenuNative";
import { useRecoveredImageFallback } from "./recoveredMenuImages";
import { ProgressiveMenuPhoto, prepareMenuHeroPhoto } from "./ProgressiveMenuPhoto";
import { qrPhotoVariants } from "./qrPhotoVariants.mjs";
import "./QRMenu.css";
import "./QRMenuWinter.css";
import "./QRMenuPhotoOpen.css";
import "./QRMenuSchedule.css";
import "./QRMenuProductDetail.css";
import QRTrufflePhotoLayers from "./QRTrufflePhotoLayers";
import {qrCoffeePhotoLayersFor} from "./qrCoffeePhotoLayers.mjs";
import {qrTruffleLayersFor} from "./qrTrufflePhotoLayers.mjs";
import BC1ProductFacts from "./BC1ProductFacts";
import {qrProductFacts,productFactsForLocale,isBC5Truffle,isLemonButterChicken} from "./qrProductFacts.mjs";
import { ApprovedPhotoViewer, ApprovedMenuSettings, menuDesignText, useApprovedMenuPrefs } from "./ApprovedQRMenuDesign";
import "./ApprovedQRMenuDesign.css";
import {projectBC5,adjustBowl,bowlLine,bowlOptions} from "./bc5MenuProjection.mjs";
import "./bc5Bowl.css";
import { isNewProduct, tagsForProduct } from "./qrMenuTags.mjs";
import {cleanQrDisplaySchedule,qrBakuSlot,qrIsScheduledNovelty,qrOfferDisplay,qrProductDisplay,qrOrderCategories,qrHasExplicitCategoryOrder} from "./qrDisplaySchedule.mjs";
import { qrMenuDisplayLocale, qrMenuTitle } from "./qrMenuTitle.mjs";
import { qrBuilderOverlay, qrBuilderLocalize, qrBuilderOffer,qrWinterFeatured, qrBuilderText, qrBuilderApplyOrder } from "./qrMenuBuilder.mjs";
import QRPaperTag from "./QRPaperTag";
import BC1SpecialOffer from "./BC1SpecialOffer";
import { startBakuWeather, currentWeatherPresentation } from "./bc1Weather";
import { List, X } from "lucide-react";
import { qrGuestIcons } from "./qrGuestIcons.mjs";
import "./BC1MenuPreview.css";
import "./ExtraPublishedQR.css";
import { projectBC4, localizeBC4, selectedBC4, changeBC4Cart } from "./bc4MenuProjection.mjs";
const bc4CopyOnly = {
  ru:{choose:"Выберите вариант",pending:"Цена не подтверждена",addon:"Бесплатная добавка",addonNeedsItem:"Сначала добавьте блюдо или напиток",cart:"Корзина для расчёта суммы. Заказ не отправляется. Сервисный сбор (10%) не включён."},
  az:{choose:"Variant seçin",pending:"Qiymət təsdiqlənməyib",addon:"Pulsuz əlavə",addonNeedsItem:"Əvvəlcə yemək və ya içki əlavə edin",cart:"Səbət yalnız məbləği hesablamaq üçündür. Sifariş göndərilmir. Xidmət haqqı (10%) daxil deyil."},
  en:{choose:"Choose an option",pending:"Price not confirmed",addon:"Free add-on",addonNeedsItem:"Add a dish or drink first",cart:"Use the cart to calculate your total. Orders are not sent. Service charge (10%) is not included."},
};
const categoryOrder = {
  breakfast: ["ЗАВТРАК", "КОФЕ", "САЛАТЫ", "ЧАЙ", "ХОЛОДНЫЙ КОФЕ", "ДЕСЕРТЫ", "ЗАКУСКИ", "ГОРЯЧИЕ БЛЮДА", "СУПЫ", "ПИЦЦА", "ЛИМОНАДЫ", "ХОЛОДНЫЕ НАПИТКИ", "Новинки", "EKSTRA KITCHEN", "EKSTRA BAR"],
  lunch: ["САЛАТЫ", "БУРГЕРЫ", "СЭНДВИЧИ", "ЗАКУСКИ", "ГОРЯЧИЕ БЛЮДА", "ЛИМОНАДЫ", "ХОЛОДНЫЕ НАПИТКИ", "ПИЦЦА", "СУПЫ", "ЗАВТРАК", "ДЕСЕРТЫ", "КОФЕ", "ХОЛОДНЫЙ КОФЕ", "ЧАЙ", "Новинки", "EKSTRA KITCHEN", "EKSTRA BAR"],
  evening: ["ГОРЯЧИЕ БЛЮДА", "ЗАКУСКИ", "БУРГЕРЫ", "ПИЦЦА", "СЭНДВИЧИ", "ЛИМОНАДЫ", "ХОЛОДНЫЕ НАПИТКИ", "ВИНО", "ДЕСЕРТЫ", "КОФЕ", "ЧАЙ", "ХОЛОДНЫЙ КОФЕ", "ЗАВТРАК", "Новинки", "EKSTRA KITCHEN", "EKSTRA BAR"],
  night: ["ГОРЯЧИЕ БЛЮДА", "ЗАКУСКИ", "БУРГЕРЫ", "СЭНДВИЧИ", "ПИЦЦА", "СУПЫ", "ЛИМОНАДЫ", "ХОЛОДНЫЕ НАПИТКИ", "ДЕСЕРТЫ", "КОФЕ", "ЧАЙ", "ХОЛОДНЫЙ КОФЕ", "ЗАВТРАК", "Новинки", "EKSTRA KITCHEN", "EKSTRA BAR"]
};
const getWeatherKind = (weather) => {
  if (!weather) return "clear";
  if (weather.precipitation >= 1 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95].includes(weather.weatherCode)) return "rainy";
  if (weather.windSpeed >= 9 || weather.windGust >= 14) return "windy";
  if (weather.maxTemperature >= 30 || weather.apparentTemperature >= 31) return "sunny";
  if (weather.maxTemperature <= 17) return "cool";
  if ([2, 3, 45, 48].includes(weather.weatherCode)) return "cloudy";
  return "sunny";
};
// Weather affects only the header atmosphere; the order always follows Baku time.
const getContextualCategoryOrder = (moment) => {
  const base = categoryOrder[moment] || categoryOrder.lunch;
  const extras = base.filter((name) => /^ekstra/i.test(name));
  const standard = base.filter((name) => !/^ekstra/i.test(name) && name !== "Новинки");
  return [...standard, "Новинки", ...extras];
};
const productPriority = {
  breakfast: [/капучино.*круассан|cappucc.*croissant|kapuç.*kruassan/i, /сырник|sırnik|syrniki/i, /шакшук|şakşuka|shakshuka/i, /омлет|omlet|omelette/i, /яичниц|yumurta|fried eggs/i, /нью-йорк.*завтрак|new york.*breakfast|nyu-york.*səhər/i, /бейгл.*лосос|bagel.*salmon|beygel.*qızılbalıq/i, /гранол|qranola|granola/i, /овсян.*каш|yulaf.*sıyıq|oatmeal/i],
  lunch: [/салат|salat|salad/i, /бургер|burger/i, /сэндвич|sandwich|sendviç/i, /хумус|humus|hummus/i, /боул|bowl/i, /закуск|qəlyanalt|starter/i, /лимонад|limonad|lemonade/i],
  evening: [/стейк|steak|рибай|ribeye/i, /утк|duck|ördək/i, /нарезк|ассорти|platter|selection|сэт|сет|set/i, /бургер|burger/i, /пицц|pizza/i, /сэндвич|sandwich|sendviç/i],
  night: [/сырн.*сет|cheese.*set|pendir.*set/i, /вителло|vitello|тоннат|tonnato/i, /брускет|bruschett/i, /стейк|steak|рибай|ribeye|утк|duck|ördək/i, /бургер|burger/i, /сэндвич|sandwich|sendviç/i, /пицц|pizza/i]
};
const getMealMoment = (hour) => hour >= 8 && hour < 12 ? "breakfast" : hour >= 12 && hour < 18 ? "lunch" : hour >= 18 && hour < 20 ? "evening" : "night";
const getContextualOfferCopy = (language, moment, weatherKind, product) => {
  const weatherCopy = {
    az: {
      rainy: ["Yağışlı günün seçimi", "İsinmək və rahat bir fasilə üçün"],
      windy: ["Küləkli hava üçün", "İsti və rahat seçim"],
      cool: ["Sərin hava üçün", "İsti və rahat seçim"],
      sunny: ["Günün təravətli seçimi", "İsti Bakıda sərin fasilə"],
      cloudy: ["Bugünün rahat seçimi", "Gözəl fasilə üçün"],
      clear: ["Bugünün seçimi", "Gözəl fasilə üçün"]
    },
    ru: {
      rainy: ["Выбор для дождливого дня", "Чтобы согреться и сделать паузу"],
      windy: ["Для ветреной погоды", "Тёплый и уютный выбор"],
      cool: ["Для прохладного дня", "Тёплый и уютный выбор"],
      sunny: ["Освежающий выбор дня", "Прохладная пауза в жарком Баку"],
      cloudy: ["Уютный выбор дня", "Для приятной паузы"],
      clear: ["Выбор дня", "Для приятной паузы"]
    },
    en: {
      rainy: ["A rainy-day choice", "To warm up and take a pause"],
      windy: ["For a windy day", "A warm, comforting choice"],
      cool: ["For a cool day", "A warm, comforting choice"],
      sunny: ["A refreshing choice", "A cool break in warm Baku"],
      cloudy: ["Today's comforting choice", "For a pleasant break"],
      clear: ["Today's choice", "For a pleasant break"]
    }
  };
  const timeCopy = {
    az: {
      breakfast: ["Səhər seçimi", "Günə yaxşı zövqlə başlayın"],
      lunch: ["Nahar seçimi", "Günün ortasında dadlı fasilə"],
      evening: ["Axşam seçimi", "Axşam üçün zövqlü seçim"],
      night: ["Axşam üçün seçim", "Gözəl günün dadlı davamı"]
    },
    ru: {
      breakfast: ["Утренний выбор", "Начните день со вкусом"],
      lunch: ["Выбор на обед", "Вкусная пауза в середине дня"],
      evening: ["Выбор на вечер", "Вкусный вариант для вашего вечера"],
      night: ["Выбор к вечеру", "Вкусное продолжение хорошего дня"]
    },
    en: {
      breakfast: ["Morning choice", "Start the day with great taste"],
      lunch: ["Lunch choice", "A delicious pause in the day"],
      evening: ["Evening choice", "A tasteful choice for your evening"],
      night: ["For the evening", "A delicious end to a good day"]
    }
  };
  const dessertCopy = {
    az: ["Günün şirin seçimi", "Fasilənizə şirin bir toxunuş"],
    ru: ["Сладкий выбор дня", "Для приятной паузы с десертом"],
    en: ["A sweet choice", "A little treat for your break"]
  };
  if (isDessert(product)) return dessertCopy[language] || dessertCopy.ru;

  // Weather-led wording such as “refreshing” belongs only to drinks. Food,
  // salads and breakfast items use the relevant time-of-day recommendation.
  if (!isLowPriorityDrink(product)) return timeCopy[language]?.[moment] || timeCopy.ru.lunch;

  const hasWeatherPriority = ["rainy", "windy", "cool", "sunny"].includes(weatherKind);
  return (hasWeatherPriority ? weatherCopy : timeCopy)[language]?.[hasWeatherPriority ? weatherKind : moment]
    || timeCopy.ru.lunch;
};
const productMomentRank = (product, moment) => {
  const haystack = `${product.name || ""} ${product.sourceName || ""} ${product.description || ""} ${product.sourceDescription || ""} ${product.category || ""}`;
  const index = (productPriority[moment] || []).findIndex((pattern) => pattern.test(haystack));
  return index < 0 ? 999 : index;
};
const productSearchText = (product) => `${product.name || ""} ${product.sourceName || ""} ${product.translationKey || ""} ${product.description || ""} ${product.sourceDescription || ""} ${product.category || ""}`.toLocaleLowerCase("ru-RU");
const isBurgerOrSandwich = (product) => /бургер|burger|сэндвич|sandwich|sendviç/.test(productSearchText(product));
const isDessert = (product) => product.category === "ДЕСЕРТЫ" || /десерт|dessert|şirniyyat/.test(productSearchText(product));
const isCoffee = (product) => ["КОФЕ", "ХОЛОДНЫЙ КОФЕ"].includes(product.category) || /кофе|coffee|qəhvə|капуч|cappucc|латте|latte|раф|americano|американо|эспрессо|espresso/.test(productSearchText(product));
const isMainDish = (product) => product.category === "ГОРЯЧИЕ БЛЮДА";
const isIcedTea = (product) => /айс[\s-]*ти|ice[\s-]*tea|iced[\s-]*tea|soyuq\s+çay/.test(productSearchText(product));
const isWineOrProsecco = (product) => /вино|wine|şərab|prosecco|просекко/.test(productSearchText(product));
const isExtraCategory = (product) => /^(ekstra|extra|əlavə|экстра|дополн)/i.test(String(product?.category || "").trim());
const isLowPriorityDrink = (product) => /^(КОФЕ|ХОЛОДНЫЙ КОФЕ|ЧАЙ|ЛИМОНАДЫ|ХОЛОДНЫЕ НАПИТКИ)$/i.test(String(product?.category || ""));
const isBottledOrPackagedDrink = (product) => /вода|water|сок|juice|cola|кола|фанта|fanta|спрайт|sprite|тоник|tonic|red\s*bull|энергет/i.test(productSearchText(product));
const contextualRank = (value, order) => {
  const key = normalizeCategoryKey(value);
  const index = order.findIndex((name) => normalizeCategoryKey(name) === key);
  return index < 0 ? 998 : index;
};
const isVerifiedAdult = (profile) => profile?.age_verified_18 === true || profile?.is_adult_verified === true;
const pairingCategories = {
  "\u0417\u0410\u0412\u0422\u0420\u0410\u041A": ["\u041A\u041E\u0424\u0415", "\u0425\u041E\u041B\u041E\u0414\u041D\u042B\u0419 \u041A\u041E\u0424\u0415", "\u041B\u0418\u041C\u041E\u041D\u0410\u0414\u042B"],
  "\u0417\u0410\u041A\u0423\u0421\u041A\u0418": ["\u041B\u0418\u041C\u041E\u041D\u0410\u0414\u042B", "\u0425\u041E\u041B\u041E\u0414\u041D\u042B\u0415 \u041D\u0410\u041F\u0418\u0422\u041A\u0418", "\u0421\u0410\u041B\u0410\u0422\u042B"],
  "\u0421\u0423\u041F\u042B": ["\u0417\u0410\u041A\u0423\u0421\u041A\u0418", "\u0427\u0410\u0419", "\u0421\u0410\u041B\u0410\u0422\u042B"],
  "\u0421\u0410\u041B\u0410\u0422\u042B": ["\u041B\u0418\u041C\u041E\u041D\u0410\u0414\u042B", "\u0425\u041E\u041B\u041E\u0414\u041D\u042B\u0419 \u041A\u041E\u0424\u0415", "\u0413\u041E\u0420\u042F\u0427\u0418\u0415 \u0411\u041B\u042E\u0414\u0410"],
  "\u0413\u041E\u0420\u042F\u0427\u0418\u0415 \u0411\u041B\u042E\u0414\u0410": ["\u041B\u0418\u041C\u041E\u041D\u0410\u0414\u042B", "\u0421\u0410\u041B\u0410\u0422\u042B", "\u0425\u041E\u041B\u041E\u0414\u041D\u042B\u0415 \u041D\u0410\u041F\u0418\u0422\u041A\u0418"],
  "\u041F\u0418\u0426\u0426\u0410": ["\u041B\u0418\u041C\u041E\u041D\u0410\u0414\u042B", "\u0421\u0410\u041B\u0410\u0422\u042B", "\u0425\u041E\u041B\u041E\u0414\u041D\u042B\u0415 \u041D\u0410\u041F\u0418\u0422\u041A\u0418"],
  "\u0414\u0415\u0421\u0415\u0420\u0422\u042B": ["\u041A\u041E\u0424\u0415", "\u0427\u0410\u0419", "\u0425\u041E\u041B\u041E\u0414\u041D\u042B\u0419 \u041A\u041E\u0424\u0415"],
  "\u041A\u041E\u0424\u0415": ["\u0414\u0415\u0421\u0415\u0420\u0422\u042B", "\u0417\u0410\u0412\u0422\u0420\u0410\u041A"],
  "\u0425\u041E\u041B\u041E\u0414\u041D\u042B\u0419 \u041A\u041E\u0424\u0415": ["\u0414\u0415\u0421\u0415\u0420\u0422\u042B", "\u0417\u0410\u0412\u0422\u0420\u0410\u041A"],
  "\u041B\u0418\u041C\u041E\u041D\u0410\u0414\u042B": ["\u0421\u0410\u041B\u0410\u0422\u042B", "\u0413\u041E\u0420\u042F\u0427\u0418\u0415 \u0411\u041B\u042E\u0414\u0410", "\u041F\u0418\u0426\u0426\u0410"],
  "\u0427\u0410\u0419": ["\u0414\u0415\u0421\u0415\u0420\u0422\u042B", "\u0417\u0410\u0412\u0422\u0420\u0410\u041A"],
  "\u0425\u041E\u041B\u041E\u0414\u041D\u042B\u0415 \u041D\u0410\u041F\u0418\u0422\u041A\u0418": ["\u0413\u041E\u0420\u042F\u0427\u0418\u0415 \u0411\u041B\u042E\u0414\u0410", "\u041F\u0418\u0426\u0426\u0410", "\u0421\u0410\u041B\u0410\u0422\u042B"],
  "\u041D\u043E\u0432\u0438\u043D\u043A\u0438": ["\u041A\u041E\u0424\u0415", "\u041B\u0418\u041C\u041E\u041D\u0410\u0414\u042B", "\u0421\u0410\u041B\u0410\u0422\u042B"]
};
const money = (value) => `${Number(value || 0).toFixed(2)} \u20BC`;
const categoryLabel = (value) => {
  if (value.toLocaleLowerCase("ru-RU") === "новинки") return "Новинки";
  const normalized = value.toLocaleLowerCase("ru-RU");
  return normalized.charAt(0).toLocaleUpperCase("ru-RU") + normalized.slice(1);
};
const categoryTranslations = {
  az: {
    "Все": "Hamısı", "Новинки": "Yeniliklər", "ЗАВТРАК": "Səhər yeməyi", "КОФЕ": "Qəhvə",
    "ЧАЙ": "Çay", "ХОЛОДНЫЙ КОФЕ": "Soyuq qəhvə", "ДЕСЕРТЫ": "Desertlər", "САЛАТЫ": "Salatlar",
    "СУПЫ": "Şorbalar", "ГОРЯЧИЕ БЛЮДА": "İsti yeməklər", "ЗАКУСКИ": "Qəlyanaltılar", "ПИЦЦА": "Pizza",
    "ЛИМОНАДЫ": "Limonadlar", "ХОЛОДНЫЕ НАПИТКИ": "Soyuq içkilər", "EKSTRA KITCHEN": "Əlavələr · Mətbəx",
    "EKSTRA BAR": "Əlavələr · Bar"
  },
  ru: {
    "Все": "Все", "Новинки": "Новинки", "ЗАВТРАК": "Завтрак", "КОФЕ": "Кофе", "ЧАЙ": "Чай",
    "ХОЛОДНЫЙ КОФЕ": "Холодный кофе", "ДЕСЕРТЫ": "Десерты", "САЛАТЫ": "Салаты", "СУПЫ": "Супы",
    "ГОРЯЧИЕ БЛЮДА": "Горячие блюда", "ЗАКУСКИ": "Закуски", "ПИЦЦА": "Пицца", "ЛИМОНАДЫ": "Лимонады",
    "ХОЛОДНЫЕ НАПИТКИ": "Холодные напитки", "EKSTRA KITCHEN": "Дополнения · Кухня", "EKSTRA BAR": "Дополнения · Бар"
  },
  en: {
    "Все": "All", "Новинки": "New", "ЗАВТРАК": "Breakfast", "КОФЕ": "Coffee", "ЧАЙ": "Tea",
    "ХОЛОДНЫЙ КОФЕ": "Cold coffee", "ДЕСЕРТЫ": "Desserts", "САЛАТЫ": "Salads", "СУПЫ": "Soups",
    "ГОРЯЧИЕ БЛЮДА": "Main dishes", "ЗАКУСКИ": "Starters", "ПИЦЦА": "Pizza", "ЛИМОНАДЫ": "Lemonades",
    "ХОЛОДНЫЕ НАПИТКИ": "Cold drinks", "EKSTRA KITCHEN": "Extras · Kitchen", "EKSTRA BAR": "Extras · Bar"
  }
};
Object.assign(categoryTranslations.az, {
  "SƏHƏR YEMƏYİ": "Səhər yeməyi", "SƏHƏR YEMƏKLƏRİ": "Səhər yeməkləri", "QƏHVƏ": "Qəhvə", "ÇAY": "Çay", "BUZLU ÇAY": "Buzlu çay", "BUZLU QƏHVƏ": "Buzlu qəhvə", "SOYUQ QƏHVƏ": "Soyuq qəhvə", "DESERTLƏR": "Desertlər", "ŞİRNİYYATLAR": "Şirniyyatlar", "SALATLAR": "Salatlar", "ŞORBALAR": "Şorbalar", "İSTİ YEMƏKLƏR": "İsti yeməklər", "İSTİ İÇKİLƏR": "İsti içkilər", "QƏLYANALTILAR": "Qəlyanaltılar", "LİMONADLAR": "Limonadlar", "KOKTEYLLƏR": "Kokteyllər", "MİLKŞEYKLƏR": "Milkşeyklər", "SOYUQ İÇKİLƏR": "Soyuq içkilər", "UŞAQ MENYUSU": "Uşaq menyusu", "ŞƏRAB": "Şərab", "Chefdən Xüsusi Yeni Menyu": "Şefdən xüsusi yeni menyu", "Rostbifli Yeməklər (Yenılık Chefdən)": "Rostbifli yeməklər · Şefdən yenilik", "Əlavə Mətbəx": "Əlavə mətbəx", "Əlavə Bar": "Əlavə bar", "ƏLAVƏLƏR · MƏTBƏX": "Əlavələr · Mətbəx", "ƏLAVƏLƏR · BAR": "Əlavələr · Bar"
});
Object.assign(categoryTranslations.ru, {
  "SƏHƏR YEMƏYİ": "Завтрак", "SƏHƏR YEMƏKLƏRİ": "Завтраки", "QƏHVƏ": "Кофе", "ÇAY": "Чай", "BUZLU ÇAY": "Холодный чай", "BUZLU QƏHVƏ": "Холодный кофе", "SOYUQ QƏHVƏ": "Холодный кофе", "DESERTLƏR": "Десерты", "ŞİRNİYYATLAR": "Десерты", "SALATLAR": "Салаты", "ŞORBALAR": "Супы", "İSTİ YEMƏKLƏR": "Горячие блюда", "İSTİ İÇKİLƏR": "Горячие напитки", "QƏLYANALTILAR": "Закуски", "LİMONADLAR": "Лимонады", "KOKTEYLLƏR": "Коктейли", "MİLKŞEYKLƏR": "Милкшейки", "SOYUQ İÇKİLƏR": "Холодные напитки", "UŞAQ MENYUSU": "Детское меню", "ŞƏRAB": "Вино", "Chefdən Xüsusi Yeni Menyu": "Новое меню от шефа", "Rostbifli Yeməklər (Yenılık Chefdən)": "Блюда с ростбифом · Новинки от шефа", "Əlavə Mətbəx": "Экстра кухня", "Əlavə Bar": "Экстра бар", "ƏLAVƏLƏR · MƏTBƏX": "Дополнения · Кухня", "ƏLAVƏLƏR · BAR": "Дополнения · Бар"
});
Object.assign(categoryTranslations.en, {
  "SƏHƏR YEMƏYİ": "Breakfast", "SƏHƏR YEMƏKLƏRİ": "Breakfast", "QƏHVƏ": "Coffee", "ÇAY": "Tea", "BUZLU ÇAY": "Iced tea", "BUZLU QƏHVƏ": "Iced coffee", "SOYUQ QƏHVƏ": "Cold coffee", "DESERTLƏR": "Desserts", "ŞİRNİYYATLAR": "Desserts", "SALATLAR": "Salads", "ŞORBALAR": "Soups", "İSTİ YEMƏKLƏR": "Main dishes", "İSTİ İÇKİLƏR": "Hot drinks", "QƏLYANALTILAR": "Starters", "LİMONADLAR": "Lemonades", "KOKTEYLLƏR": "Cocktails", "MİLKŞEYKLƏR": "Milkshakes", "SOYUQ İÇKİLƏR": "Cold drinks", "UŞAQ MENYUSU": "Kids menu", "ŞƏRAB": "Wine", "Chefdən Xüsusi Yeni Menyu": "Chef's new specials", "Rostbifli Yeməklər (Yenılık Chefdən)": "Roast beef dishes · Chef's new specials", "Əlavə Mətbəx": "Kitchen extras", "Əlavə Bar": "Bar extras", "ƏLAVƏLƏR · MƏTBƏX": "Extras · Kitchen", "ƏLAVƏLƏR · BAR": "Extras · Bar"
});
const uiText = {
  az: {
    quote: "Günün sözü", menu: "Menyu", cart: "Səbət", bill: "Hesab", info: "Məlumat", soon: "tezliklə",
    soonMessage: "bölməsi tezliklə istifadəyə veriləcək", search: "Yemək axtar", feels: "Hiss olunur", wind: "Külək",
    table: "Masa", tableAction: "Menyudan birbaşa sifariş edin", yourTable: "SİZİN MASA",
    information: "Məlumat", hours: "İş saatları", schedule: "B.e.–Şənbə · 09:00–22:00", sunday: "Bazar günü · bağlıdır",
    wifi: "Wi‑Fi", password: "şifrə", branch: "Filial", social: "Sosial şəbəkələr", waiter: "Ofisiant çağır",
    tapWifi: "Şifrəni göstərmək üçün toxunun", wifiCopied: "",
    add: "Əlavə et", addToOrder: "Sifarişə əlavə et", addToCart: "Səbətə", added: "Əlavə edildi ✓", addedToOrder: "sifarişə əlavə edildi", unavailable: "MÜVƏQQƏTİ YOXDUR", zoom: "Böyüt",
    openPhoto: "Foto və təsviri aç", close: "Bağla", pairsEyebrow: "Uyğun seçimlər", pairsTitle: "Bununla birlikdə seçirlər",
    beforeSending: "Göndərməzdən əvvəl", yourOrder: "Sifarişiniz", emptyCart: "Səbət hələ boşdur",
    emptyCartText: "Menyudan məhsul əlavə edin — onlar burada görünəcək.", goToMenu: "Menyuya keç",
    total: "Cəmi", sendOrder: "Sifarişi göndər", sending: "Göndərilir…", items: "məhsul",
    scanTable: "Sifariş üçün masanızdakı QR-kodu skan edin", stoppedNotice: "Məhsul stop-listdədir",
    breakfastChoice: "Səhər seçimi", breakfastNote: "Günə yüngül başlanğıc", lunchChoice: "Nahar seçimi",
    lunchNote: "Günün fasiləsi üçün uyğundur", dinnerChoice: "Axşam seçimi", dinnerNote: "Axşam üçün daha dolğun dad",
    smartPicks: "İndi sınayın", smartPicksNote: "",
    quoteLines: ["Günün dadı olmalıdır.", "Yaxşı qəhvə günün ritmini yaradır.", "Sevdiyiniz dadlar günü gözəlləşdirir.", "Dad əhvaldan başlayır."]
  },
  ru: {
    quote: "Цитата дня", menu: "Меню", cart: "Корзина", bill: "Счёт", info: "Инфо", soon: "скоро",
    soonMessage: "будет доступен в скором времени", search: "Поиск блюд", feels: "Ощущается", wind: "Ветер",
    table: "Стол", tableAction: "Закажите прямо из меню", yourTable: "ВАШ СТОЛ",
    information: "Информация", hours: "Время работы", schedule: "Пн–Сб · 09:00–22:00", sunday: "Воскресенье · закрыто",
    wifi: "Wi‑Fi", password: "пароль", branch: "Филиал", social: "Социальные сети", waiter: "Вызвать официанта",
    tapWifi: "Нажмите, чтобы показать пароль", wifiCopied: "",
    add: "Добавить", addToOrder: "Добавить в заказ", addToCart: "В корзину", added: "Добавлено ✓", addedToOrder: "добавлено в заказ", unavailable: "ВРЕМЕННО НЕТ", zoom: "Увеличить",
    openPhoto: "Открыть фото и описание", close: "Закрыть", pairsEyebrow: "Хорошо сочетается", pairsTitle: "С этим блюдом берут",
    beforeSending: "Перед отправкой", yourOrder: "Ваш заказ", emptyCart: "Корзина пока пуста",
    emptyCartText: "Добавьте блюда из меню — они появятся здесь.", goToMenu: "Перейти в меню",
    total: "Итого", sendOrder: "Отправить заказ", sending: "Отправляем…", items: "позиции",
    scanTable: "Для заказа отсканируйте QR-код на вашем столе", stoppedNotice: "Позиция находится в stop-list",
    breakfastChoice: "Утренний выбор", breakfastNote: "Лёгкое начало дня", lunchChoice: "Выбор к обеду",
    lunchNote: "Подходит для дневной паузы", dinnerChoice: "Вечерний выбор", dinnerNote: "Более насыщенный вкус к вечеру",
    smartPicks: "Попробуйте сейчас", smartPicksNote: "",
    quoteLines: ["У дня должен быть вкус.", "Хороший кофе задаёт ритм дня.", "Любимые вкусы делают день лучше.", "Вкус начинается с настроения."]
  },
  en: {
    quote: "Quote of the day", menu: "Menu", cart: "Cart", bill: "Bill", info: "Info", soon: "soon",
    soonMessage: "will be available soon", search: "Search dishes", feels: "Feels like", wind: "Wind",
    table: "Table", tableAction: "Order directly from the menu", yourTable: "YOUR TABLE",
    information: "Information", hours: "Opening hours", schedule: "Mon–Sat · 09:00–22:00", sunday: "Sunday · closed",
    wifi: "Wi‑Fi", password: "password", branch: "Branch", social: "Social media", waiter: "Call a waiter",
    tapWifi: "Tap to reveal password", wifiCopied: "",
    add: "Add", addToOrder: "Add to Order", addToCart: "To cart", added: "Added ✓", addedToOrder: "added to your order", unavailable: "TEMPORARILY UNAVAILABLE", zoom: "Enlarge",
    openPhoto: "Open photo and description", close: "Close", pairsEyebrow: "Pairs well with", pairsTitle: "Recommended with this item",
    beforeSending: "Before sending", yourOrder: "Your order", emptyCart: "Your cart is empty",
    emptyCartText: "Add items from the menu and they will appear here.", goToMenu: "Go to menu",
    total: "Total", sendOrder: "Send order", sending: "Sending…", items: "items",
    scanTable: "To order, scan the QR code on your table", stoppedNotice: "This item is on the stop list",
    breakfastChoice: "Morning choice", breakfastNote: "A light start to the day", lunchChoice: "Lunch choice",
    lunchNote: "Perfect for a midday break", dinnerChoice: "Evening choice", dinnerNote: "A richer flavour for the evening",
    smartPicks: "Try it now", smartPicksNote: "",
    quoteLines: ["Every day should have flavour.", "Good coffee sets the rhythm of the day.", "Favourite flavours make the day better.", "Flavour starts with a mood."]
  }
};
const weatherTitles = {
  az: { rainy: "Yağışlı", windy: "Küləkli", sunny: "Günəşli", cool: "Sərin", cloudy: "Buludlu", clear: "Açıq" },
  ru: { rainy: "Дождливо", windy: "Ветрено", sunny: "Солнечно", cool: "Прохладно", cloudy: "Пасмурно", clear: "Ясно" },
  en: { rainy: "Rainy", windy: "Windy", sunny: "Sunny", cool: "Cool", cloudy: "Cloudy", clear: "Clear" }
};
const nightWeatherTitles = {
  az: { rainy: "Yağışlı gecə", windy: "Küləkli gecə", sunny: "Açıq gecə", cool: "Sərin gecə", cloudy: "Buludlu gecə", clear: "Açıq gecə" },
  ru: { rainy: "Дождливая ночь", windy: "Ветреная ночь", sunny: "Ясная ночь", cool: "Прохладная ночь", cloudy: "Облачная ночь", clear: "Ясная ночь" },
  en: { rainy: "Rainy night", windy: "Windy night", sunny: "Clear night", cool: "Cool night", cloudy: "Cloudy night", clear: "Clear night" }
};
const displayBranchName = (branch) => branch === "BC1" ? "Barista&Chef R.Behbudov" : `Barista&Chef · ${branch}`;
const photoClass = (product) => {
  if (String(product.image || "").includes("/menu/bc-087-water-full.webp")) return "water-bottle-photo";
  if (product.category === "\u041B\u0418\u041C\u041E\u041D\u0410\u0414\u042B") return "lemonade-photo";
  if (product.category === "\u0425\u041E\u041B\u041E\u0414\u041D\u042B\u0415 \u041D\u0410\u041F\u0418\u0422\u041A\u0418") return "cold-drink-photo";
  return undefined;
};
const photoStyle = (product) => product.image && !qrPhotoVariants(product.image)
  ? { "--photo": `url(${JSON.stringify(product.image)})` }
  : undefined;
const dailyQuotes = [
  "\u041B\u044E\u0431\u0438\u043C\u044B\u0435 \u0432\u043A\u0443\u0441\u044B \u0434\u0435\u043B\u0430\u044E\u0442 \u0434\u0435\u043D\u044C \u043B\u0443\u0447\u0448\u0435.",
  "\u0412\u043A\u0443\u0441 \u043D\u0430\u0447\u0438\u043D\u0430\u0435\u0442\u0441\u044F \u0441 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D\u0438\u044F.",
  "\u0425\u043E\u0440\u043E\u0448\u0438\u0439 \u043A\u043E\u0444\u0435 \u0437\u0430\u0434\u0430\u0451\u0442 \u0440\u0438\u0442\u043C.",
  "\u0423 \u0434\u043D\u044F \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u0432\u043A\u0443\u0441.",
  "\u041F\u0430\u0443\u0437\u0430 \u0442\u043E\u0436\u0435 \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u043E\u0441\u043E\u0431\u0435\u043D\u043D\u043E\u0439.",
  "\u041F\u0440\u043E\u0441\u0442\u044B\u0435 \u043C\u043E\u043C\u0435\u043D\u0442\u044B \u0437\u0430\u043F\u043E\u043C\u0438\u043D\u0430\u044E\u0442\u0441\u044F \u0432\u043A\u0443\u0441\u043E\u043C.",
  "\u0421\u0435\u0433\u043E\u0434\u043D\u044F \u0441\u0442\u043E\u0438\u0442 \u043F\u043E\u043F\u0440\u043E\u0431\u043E\u0432\u0430\u0442\u044C \u043D\u043E\u0432\u043E\u0435.",
  "\u041B\u044E\u0431\u0438\u043C\u044B\u0439 \u0441\u0442\u043E\u043B \u0432\u0441\u0435\u0433\u0434\u0430 \u043A\u0441\u0442\u0430\u0442\u0438.",
  "\u0412\u043A\u0443\u0441 \u2014 \u044D\u0442\u043E \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D\u0438\u0435 \u043C\u043E\u043C\u0435\u043D\u0442\u0430.",
  "\u041D\u0435\u0441\u043F\u0435\u0448\u043D\u043E. \u0421\u0432\u0435\u0436\u043E. \u0421 \u0443\u0434\u043E\u0432\u043E\u043B\u044C\u0441\u0442\u0432\u0438\u0435\u043C.",
  "\u0425\u043E\u0440\u043E\u0448\u0438\u0439 \u0432\u044B\u0431\u043E\u0440 \u043D\u0430\u0447\u0438\u043D\u0430\u0435\u0442\u0441\u044F \u0437\u0434\u0435\u0441\u044C.",
  "\u0412\u0440\u0435\u043C\u044F \u0434\u043B\u044F \u0442\u043E\u0433\u043E, \u0447\u0442\u043E \u043D\u0440\u0430\u0432\u0438\u0442\u0441\u044F.",
  "\u041D\u0435\u043C\u043D\u043E\u0433\u043E \u0432\u043A\u0443\u0441\u0430 \u2014 \u0438 \u0434\u0435\u043D\u044C \u0434\u0440\u0443\u0433\u043E\u0439.",
  "\u041A\u043E\u0444\u0435. \u041F\u0430\u0443\u0437\u0430. \u041F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0435\u043C.",
  "\u0412\u044B\u0431\u0438\u0440\u0430\u0439\u0442\u0435 \u0441\u0435\u0440\u0434\u0446\u0435\u043C. \u041D\u0430\u0441\u043B\u0430\u0436\u0434\u0430\u0439\u0442\u0435\u0441\u044C \u0432\u043A\u0443\u0441\u043E\u043C.",
  "\u041A\u0430\u0436\u0434\u044B\u0439 \u0434\u0435\u043D\u044C \u0437\u0430\u0441\u043B\u0443\u0436\u0438\u0432\u0430\u0435\u0442 \u0445\u043E\u0440\u043E\u0448\u0435\u0433\u043E \u0432\u043A\u0443\u0441\u0430."
];
function getDailyQuote() {
  const bakuDay = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Baku",
    day: "numeric"
  }).format(/* @__PURE__ */ new Date()));
  return dailyQuotes[(bakuDay - 1) % dailyQuotes.length];
}
function getBakuHour() {
  return Number(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Baku",
    hour: "2-digit",
    hourCycle: "h23"
  }).format(/* @__PURE__ */ new Date()));
}
function getBakuDayPhase(hour = getBakuHour()) {
  if (hour >= 8 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "day";
  if (hour >= 18 && hour < 20) return "evening";
  return "night";
}
function WifiQr({ ssid, password, language="ru" }) {
  const canvasRef = useRef(null);
  const wifiPayload = `WIFI:T:${password?"WPA":"nopass"};S:${qrWifiEscape(ssid)};P:${qrWifiEscape(password||"")};;`;
  useEffect(() => {
    let disposed = false;
    const render = () => window.RmsQRCode?.toCanvas?.(canvasRef.current, wifiPayload, { width: 116, margin: 1, errorCorrectionLevel: "M" });
    if (window.RmsQRCode) {
      render();
      return undefined;
    }
    const script = document.createElement("script");
    script.src = "/assets/qrcode-browser-v1.js";
    script.async = true;
    script.onload = () => { if (!disposed) render(); };
    document.head.appendChild(script);
    return () => { disposed = true; script.remove(); };
  }, [wifiPayload]);
  const hint={ru:"Наведите камеру, чтобы подключиться",az:"Qoşulmaq üçün kameranı yönəldin",en:"Scan with your camera to connect"}[language];
  return <div className="wifi-qr" aria-label="Wi-Fi QR"><canvas ref={canvasRef} /><small>{hint}</small></div>;
}

export default function QRMenu() {
  const ids=new URLSearchParams(window.location.search).getAll('extra_menu')
  return ids.length ? <ExtraPublishedQR id={ids.length===1?ids[0]:''}/> : <StandardQRMenu/>
}
function guestLanguage(){
  const savedLanguage=window.localStorage.getItem("rms-qr-language");
  if(["az","ru","en"].includes(savedLanguage))return savedLanguage;
  const browserLanguage=(window.navigator.language||"az").toLowerCase();
  return browserLanguage.startsWith("ru")?"ru":browserLanguage.startsWith("en")?"en":"az";
}
export function ExtraPublishedQR({id,draft}){
  return <ExtraMenuSource id={id} draft={draft} language={draft?"ru":guestLanguage()}>
    {menu=><StandardQRMenu key={id} independentMenu={menu} menuId={id} preview={Boolean(draft)}/>}
  </ExtraMenuSource>;
}
export function QRBranchPreview({branch,draft,name}){
  return <StandardQRMenu key={branch} branchPreview={{branch,draft,name}} preview/>;
}
function StandardQRMenu({independentMenu=null,menuId="",preview=false,branchPreview=null}={}) {
  const isIndependent=Boolean(independentMenu);
  const guestParams = new URLSearchParams(window.location.search);
  const requestedTheme = guestParams.get("theme");
  const hasRequestedTheme = ["travertine", "paper", "olive", "graphite"].includes(requestedTheme);
  const branchQuery = branchPreview?[branchPreview.branch]:guestParams.getAll("branch");
  const bc5Only = branchQuery.length === 1 && branchQuery[0].trim().toUpperCase() === "BC5";
  const bc4Only = String(branchQuery[0] || "").trim().toUpperCase() === "BC4";
  const guestBranch = bc5Only ? "BC5" : bc4Only ? "BC4" : guestParams.get("branch") || "BC1";
  const branch = isIndependent ? menuId : branchPreview?.branch || guestBranch;
  // The private preview uses this same renderer, with an in-memory draft source.
  const approvedMenuDesign = true;
  const approvedPrefs = useApprovedMenuPrefs(approvedMenuDesign, !preview);
  const [designPhoto, setDesignPhoto] = useState(null);
  const guestCartOnly = isIndependent || bc4Only || bc5Only;
  const cartOnly = preview || guestCartOnly;
  const bc5Appearance = isIndependent || branch === "BC5";
  // Keep the classic header available without touching branch data or guest preferences.
  const [liveBranchDoc, setBuilderLive] = useState(null);
  const builderLive = isIndependent ? independentMenu.document : branchPreview ? branchPreview.draft : liveBranchDoc;
  const supportsFeedback = isIndependent || qrFeedbackBranches.includes(branch);
  const ratingEnabled = supportsFeedback && builderLive?.ratings_enabled === true;
  const customVenueInfo = isIndependent || (supportsFeedback && Boolean(builderLive?.venue_info));
  const ratingScope = isIndependent ? menuId : branch;
  const [dishScores,recordDishScore] = useQRDishScores(ratingScope,ratingEnabled&&!preview);
  const winterHeader = bc5Appearance && new URLSearchParams(window.location.search).get("header") !== "classic" && !(builderLive?.winter_featured?.restore_classic === true && builderLive.winter_featured.enabled !== true);
  const [bc4Variant, setBc4Variant] = useState("");
  const [bowlCounts,setBowlCounts]=useState({});
  const guestTable = guestParams.get("table") || "";
  const guestScope = preview ? "" : navigationKey("guest",isIndependent?"menu":"branch",isIndependent?menuId:guestBranch,guestTable);
  const guestScreens = ["menu","cart","info","settings",...(!cartOnly?["bill","loyalty"]:[])];
  const table = isIndependent||preview?"":guestTable;
  const [screen, setScreenState] = useState(()=>readNavigation(guestScope&&guestScope+":screen",guestScreens,"menu"));
  const [category, setCategoryState] = useState(()=>readNavigation(guestScope&&guestScope+":category",null,"Все"));
  const setScreen = value => {
    if(!guestScreens.includes(value))return;
    setScreenState(value);
    writeNavigation(guestScope&&guestScope+":screen",value,"menu");
  };
  const setCategory = value => {
    setCategoryState(value);
    writeNavigation(guestScope&&guestScope+":category",value,"Все");
  };
  const categoryDialog = useRef(null);
  // The approved default is large cards; guest selections are device-local.
  const [legacyMenuView] = useState(() => (new URLSearchParams(window.location.search).get("branch") || "BC1") === "BC1" ? "grid" : "list");
  const menuView = approvedMenuDesign ? approvedPrefs.view : legacyMenuView;
  const [cart, setCart] = useState([]);
  const [notice, setNotice] = useState("");
  const [lastAddedId, setLastAddedId] = useState(null);
  const [liveBranchProducts, setProducts] = useState([]);
  const independentProducts=useMemo(()=>isIndependent?qrBuilderOverlay([],builderLive,menuId,{allowNew:true}):null,[isIndependent,builderLive,menuId]);
  const products=independentProducts||liveBranchProducts;
  const [productTags, setProductTags] = useState({});
  const [branchLoading, setLoading] = useState(true);
  const loading=!isIndependent&&branchLoading;
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState(null);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [bonusRequest, setBonusRequest] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isProductClosing, setIsProductClosing] = useState(false);
  const [dayOfferPhase, setDayOfferPhase] = useState("hidden");
  const dayOfferShownRef = useRef(false);
  const productModalRef = useRef(null);
  const productModalCardRef = useRef(null);
  const productCloseTimerRef = useRef(null);
  const productReturnFocusRef = useRef(null);
  const browseScrollRef = useRef(0);
  const [modalQuantity, setModalQuantity] = useState(1);
  const [photoFullscreen, setPhotoFullscreen] = useState(false);
  const [weather, setWeather] = useState(null);
  const [weatherStatus, setWeatherStatus] = useState("loading");
  const [branchInfo, setBranchInfo] = useState(null);
  const [configuredBranchName, setConfiguredBranchName] = useState("");
  const [configuredBackgroundTheme, setBackgroundTheme] = useState("travertine");
  const backgroundTheme = approvedMenuDesign && approvedPrefs.color !== "original" ? approvedPrefs.color : configuredBackgroundTheme;
  const [configuredRecommendations, setConfiguredRecommendations] = useState([]);
  const [dayPhase, setDayPhase] = useState("day");
  const [scheduleSlot,setScheduleSlot]=useState(qrBakuSlot);
  const bakuHour=Math.floor(scheduleSlot.minute/60);
  const [language, setLanguage] = useState(()=>preview?"ru":guestLanguage());
  const t = uiText[language];
  const dailyQuote = t.quoteLines[(new Date().getDate() - 1) % t.quoteLines.length];
  const branchName = isIndependent ? independentMenu.branch_name : configuredBranchName || branchPreview?.name || displayBranchName(branch);
  const unavailable = useMemo(() => products.filter((item) => item.is_available === false || item.is_stopped).map((item) => item.id), [products]);
  const localizeCurrentProduct = (product) => qrBuilderLocalize(product, product.bc4Projected ? localizeBC4(product, language) : localizeProduct(product, language), language);
  const displaySchedule=useMemo(()=>cleanQrDisplaySchedule(builderLive?.display_schedule),[builderLive]);
  const productDisplay=useMemo(()=>new Map(products.map(p=>[p.id,qrProductDisplay(displaySchedule,p,qrIsScheduledNovelty(p,productTags,isNewProduct),scheduleSlot)])),[products,productTags,displaySchedule,scheduleSlot]);
  const scheduledProducts=useMemo(()=>products.filter(p=>productDisplay.get(p.id)?.visible),[products,productDisplay]);
  const localizedProducts = useMemo(() => scheduledProducts.map(localizeCurrentProduct), [scheduledProducts, language]);
  const winterFeature=winterHeader?qrWinterFeatured(scheduledProducts,builderLive?.winter_featured,language,unavailable,isIndependent?{allowAnyBranch:true}:undefined):null;
  const featuredImage=winterFeature?.image;
  const [loadedFeaturedImage,setLoadedFeaturedImage]=useState(null);
  useEffect(()=>{
    if(!featuredImage)return;
    let active=true;
    void prepareMenuHeroPhoto(featuredImage).then(url=>{
      if(active)setLoadedFeaturedImage(url ? featuredImage : null);
    });
    return()=>{active=false;};
  },[featuredImage]);
  const featuredWinter=featuredImage&&loadedFeaturedImage===featuredImage?winterFeature:null;
  const independentHero=isIndependent?(products.find(p=>p.image==="/menu/starter-cappuccino.jpg")?.image||products.find(p=>p.image)?.image||"/menu/starter-cappuccino.jpg"):null;
  const winterHeroImage=featuredWinter?.image||independentHero;

  const baseCartLabels = bc4CopyOnly[language] || bc4CopyOnly.ru;
  const bc4Labels = bc5Only || isIndependent || preview ? {...baseCartLabels,cart:({
    ru:"Корзина для расчёта суммы. Заказ не отправляется.",
    az:"Səbət yalnız məbləği hesablamaq üçündür. Sifariş göndərilmir.",
    en:"Use the cart to calculate your total. Orders are not sent."
  })[language]} : baseCartLabels;
  useEffect(() => {
    let timer;
    const updatePhase = () => {
      window.clearTimeout(timer);
      const now = new Date();
      const next = qrBakuSlot(now);
      setScheduleSlot(current=>current.day===next.day&&current.minute===next.minute?current:next);
      setDayPhase(getBakuDayPhase(Math.floor(next.minute/60)));
      timer=window.setTimeout(updatePhase,60000-now.getTime()%60000);
    };
    updatePhase();
    document.addEventListener("visibilitychange",updatePhase);
    window.addEventListener("focus",updatePhase);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange",updatePhase);
      window.removeEventListener("focus",updatePhase);
    };
  }, []);
  useEffect(() => {
    if(!preview){window.localStorage.setItem("rms-qr-language", language);document.documentElement.lang = language;}
    setCart((current) => current.map(localizeCurrentProduct));
    setSelectedProduct((current) => current ? localizeCurrentProduct(current) : current);
  }, [language]);
  useEffect(() => {
    if(isIndependent)return;
    let active = true;
    setLoading(true);
    setConfiguredBranchName("");
    setBackgroundTheme("travertine");
    const menuRequest = guestCartOnly ? Promise.resolve({ data: [] }) : supabase.rpc("qr_get_public_menu", { p_branch_code: branch });
    // Every branch reads this lightweight configuration so the visual theme
    // can be controlled independently. The menu-item filter still applies
    // only to branches that use the approved shared catalogue.
    const branchMenuRequest = supabase
      .from("rms_qr_tables")
      .select("qr_code_url")
      .eq("branch_id", branch)
      .eq("table_number", branchMenuConfigTable)
      .maybeSingle();
    const recommendationsRequest = supabase.from("rms_qr_recommendations").select("*").eq("is_active", true);
    const bc4SourceRequest = bc5Only && branch === "BC5"
      ? import("./bc5InPlaceCatalogue.json").then(({ default: catalog }) => projectBC5(catalog)).catch(() => [])
      : bc4Only && branch === "BC4"
      ? import("./bc4InPlaceCatalogue.json").then(({ default: catalog }) => projectBC4(catalog)).catch(() => [])
      : Promise.resolve(null);
    setBuilderLive(null);
    setProductTags({});
    const tagsRequest=Promise.resolve(supabase.from("rms_qr_product_tags").select("product_key,tag_codes").eq("branch_code",branch)).catch(()=>({data:null}));
    const builderRequest = branchPreview ? Promise.resolve({data:{document:branchPreview.draft}}) : Promise.resolve(supabase.from("rms_qr_builder_live").select("document").eq("branch_code",branch).maybeSingle()).catch(()=>({data:null}));
    Promise.all([menuRequest, branchMenuRequest, recommendationsRequest, bc4SourceRequest, builderRequest]).then(async ([menuResult, branchMenuResult, recommendationsResult, bc4Source, builderResult]) => {
      if (!active) return;
      const { data, error } = menuResult;
      if (error && !bc4Source) flash(`\u041C\u0435\u043D\u044E \u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E: ${error.message}`);
      const live = !builderResult.error ? builderResult.data?.document : null;
      const updateTags = tagResult => { if(active&&!tagResult.error&&Array.isArray(tagResult.data))setProductTags(Object.fromEntries(tagResult.data.map(row=>[row.product_key,row.tag_codes]))); };
      // Wait for legacy NEW badges only when they affect whether an item may be shown.
      if(cleanQrDisplaySchedule(live?.display_schedule).new?.windows.length) updateTags(await tagsRequest);
      else void tagsRequest.then(updateTags);
      if (!active) return;
      setBuilderLive(live || null);
      const menuRows = Array.isArray(data) ? data : [];
      let branchMenuConfig = {};
      try {
        const parsed = JSON.parse(String(branchMenuResult.data?.qr_code_url || ""));
        if (parsed && typeof parsed === "object") branchMenuConfig = parsed;
      } catch (_error) {}
      setConfiguredBranchName(String(branchMenuConfig?.branch_name || "").trim());
      setBackgroundTheme(
        hasRequestedTheme
          ? requestedTheme
          : ["travertine", "paper", "olive", "graphite"].includes(branchMenuConfig?.background_theme)
          ? branchMenuConfig.background_theme
          : "travertine"
      );
      setProducts(qrBuilderOverlay(bc4Source ?? (guestCartOnly ? [] : prepareNativeQrRows(menuRows, branchMenuResult.error ? {} : branchMenuConfig, live).map((item) => normalizeProduct(item, branch))), live, branch));
      if (bc4Source && !bc4Source.length) flash(t.unavailable);
      const recommendationRows = Array.isArray(recommendationsResult.data) ? recommendationsResult.data : [];
      // BC1 is the approved pairing reference. All other QR branches inherit
      // the same links, while branch-specific records can still be added later.
      const inheritsBc1Recommendations = branch !== "BC1";
      setConfiguredRecommendations(recommendationRows.filter((row) => {
        const rowBranch = String(row.branch_id || "");
        return !rowBranch || rowBranch === branch || (inheritsBc1Recommendations && rowBranch === "BC1");
      }));
      setLoading(false);
    }).catch((error) => {
      if (!active) return;
      flash(`\u041C\u0435\u043D\u044E \u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E: ${error.message}`);
      setProducts([]);
      setConfiguredRecommendations([]);
      setLoading(false);
    });
    return () => { active = false; };
  }, [branch,branchPreview?.draft]);
  useEffect(() => {
    if(isIndependent||preview||customVenueInfo)return;
    let active = true;
    supabase.from("rms_qr_info").select("branch_id,wifi_name,wifi_password,working_hours,instagram").eq("branch_id", branch).maybeSingle().then(({ data }) => {
      if (active) setBranchInfo(data || null);
    });
    return () => { active = false; };
  }, [branch,preview,isIndependent,customVenueInfo]);
  useEffect(() => {
    if(isIndependent||preview)return;
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, current) => {
      setSession(current);
      if (current) window.setTimeout(loadProfile, 0); else setProfile(null);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) loadProfile();
    });
    return () => authListener.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (cartOnly) return;
    const token = sessionStorage.getItem(`rms-order:${branch}:${table}`);
    if (token) refreshOrder(token);
  }, [branch, table]);
  useEffect(() => {
    if (!order?.public_token || ["paid", "cancelled"].includes(order.status)) return;
    const timer = window.setInterval(() => refreshOrder(order.public_token), 12e3);
    return () => window.clearInterval(timer);
  }, [order?.public_token, order?.status]);
  useEffect(() => {
    if (!isIndependent && (new URLSearchParams(window.location.search).get("branch") || "BC1") === "BC1") {
      return startBakuWeather((next, status) => { setWeather(next); setWeatherStatus(status); });
    }
    let active = true;
    const directEndpoint = "https://api.open-meteo.com/v1/forecast?latitude=40.4093&longitude=49.8671&timezone=Asia%2FBaku&forecast_days=1&current=temperature_2m%2Capparent_temperature%2Cweather_code%2Cwind_speed_10m%2Cwind_gusts_10m&daily=temperature_2m_max%2Cprecipitation_sum&wind_speed_unit=ms";
    const normalizeDirectWeather = (data) => ({
      temperature: Number(data.current?.temperature_2m ?? 0),
      apparentTemperature: Number(data.current?.apparent_temperature ?? 0),
      maxTemperature: Number(data.daily?.temperature_2m_max?.[0] ?? data.current?.temperature_2m ?? 0),
      precipitation: Number(data.daily?.precipitation_sum?.[0] ?? 0),
      windSpeed: Number(data.current?.wind_speed_10m ?? 0),
      windGust: Number(data.current?.wind_gusts_10m ?? 0),
      weatherCode: Number(data.current?.weather_code ?? 0)
    });
    const loadWeather = () => fetch("/api/weather").then((response) => response.ok ? response.json() : Promise.reject()).catch(() => fetch(directEndpoint).then((response) => response.ok ? response.json() : Promise.reject()).then(normalizeDirectWeather)).then((data) => {
      if (active) setWeather(data);
    }).catch(() => {
      if (active) setWeather(null);
    });
    loadWeather();
    const timer = window.setInterval(loadWeather, 30 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (!selectedProduct) return;
    const closeOnEscape = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented || (preview && !productModalRef.current?.contains(document.activeElement))) return;
      if (event.key === "Escape" && photoFullscreen) setPhotoFullscreen(false);
      else if (event.key === "Escape") requestCloseProduct();
    };
    if(!preview) document.body.classList.add("modal-open");
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      if(!preview) document.body.classList.remove("modal-open");
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [selectedProduct, photoFullscreen, preview]);
  useEffect(() => () => window.clearTimeout(productCloseTimerRef.current), []);
  useLayoutEffect(() => {
    if (!preview || !selectedProduct) return;
    const frame = productModalRef.current?.parentElement;
    if (!frame) return;
    const toolbar = frame.closest(".qb-studio")?.querySelector(".qb-command-bar");
    const viewport = window.visualViewport;
    const measure = () => {
      const rect = frame.getBoundingClientRect();
      const frameTop = rect.top + frame.clientTop;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportBottom = viewportTop + (viewport?.height ?? window.innerHeight);
      const toolbarBox = toolbar?.getBoundingClientRect();
      const top = Math.max(frameTop, viewportTop, toolbarBox?.bottom ?? 0);
      const bottom = Math.min(frameTop + frame.clientHeight, viewportBottom);
      frame.style.setProperty("--qr-detail-top", Math.max(0, Math.min(frame.clientHeight, top - frameTop)) + "px");
      frame.style.setProperty("--qr-detail-height", Math.max(0, bottom - top) + "px");
    };
    measure();
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    viewport?.addEventListener("resize", measure);
    viewport?.addEventListener("scroll", measure);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(frame);
    if (toolbar) observer?.observe(toolbar);
    return () => {
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
      viewport?.removeEventListener("resize", measure);
      viewport?.removeEventListener("scroll", measure);
      observer?.disconnect();
      frame.style.removeProperty("--qr-detail-top");
      frame.style.removeProperty("--qr-detail-height");
    };
  }, [preview, Boolean(selectedProduct)]);
  useEffect(() => {
    if ((!approvedMenuDesign && branch !== "BC1") || !selectedProduct) return;
    const body = document.body;
    const previous = { position: body.style.position, top: body.style.top, width: body.style.width, overflow: body.style.overflow };
    const scrollY = window.scrollY;
    if (!preview) Object.assign(body.style, { position: "fixed", top: `-${scrollY}px`, width: "100%", overflow: "hidden" });
    const trapFocus = (event) => {
      if (event.key !== "Tab" || !productModalRef.current || (preview && !productModalRef.current.contains(document.activeElement))) return;
      const controls = [...productModalRef.current.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]')].filter((node) => node.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", trapFocus);
    return () => {
      if (!preview) { Object.assign(body.style, previous); window.scrollTo(0, scrollY); }
      document.removeEventListener("keydown", trapFocus);
      if (productReturnFocusRef.current?.isConnected) productReturnFocusRef.current.focus({ preventScroll: true });
    };
  }, [branch, approvedMenuDesign, Boolean(selectedProduct), preview]);
  useEffect(() => {
    if ((!approvedMenuDesign && branch !== "BC1") || !selectedProduct) return;
    productModalRef.current?.scrollTo(0, 0);
    productModalRef.current?.querySelector(".modal-close")?.focus({ preventScroll: true });
  }, [branch, approvedMenuDesign, selectedProduct?.id]);
  useEffect(() => {
    if (!selectedProduct) setPhotoFullscreen(false);
  }, [selectedProduct]);
  useLayoutEffect(() => {
    if (!selectedProduct || isProductClosing) return;
    const overlay = productModalRef.current;
    const card = productModalCardRef.current;
    if (!overlay || !card) return;
    const options = { duration: 950, easing: "ease-out", fill: "forwards" };
    overlay.animate([{ opacity: 0 }, { opacity: 1 }], options);
    card.animate([{ opacity: 0 }, { opacity: 1 }], options);
  }, [selectedProduct, isProductClosing]);
  useEffect(() => {
    if (!selectedProduct) return;
    const existingQuantity = selectedProduct.bc4Projected ? 0 : cart.find((line) => line.id === selectedProduct.id)?.qty || 0;
    setModalQuantity(Math.max(1, existingQuantity));
  }, [selectedProduct?.id]);
  const mealMoment = getMealMoment(bakuHour);
  const contextualWeatherKind = useMemo(() => getWeatherKind(weather), [weather]);
  const contextualCategoryOrder = useMemo(
    () => getContextualCategoryOrder(mealMoment),
    [mealMoment]
  );
  const offerDisplay=useMemo(()=>Object.fromEntries(["opening","williams-pineapple","croissant-cappuccino"].map(id=>[id,qrOfferDisplay(displaySchedule,id,scheduleSlot)])),[displaySchedule,scheduleSlot]);
  const specialOfferProducts = useMemo(() => {
    if (branch !== "BC1" || loading || !offerDisplay["williams-pineapple"].visible) return [];
    const ids = ["b769d1a8-fe80-430e-9df0-62f0ed82ebb0", "91d2c7d5-e397-4ed1-ae62-d6d5443fa13c"];
    const products = ids.map(id => localizedProducts.find(product => product.id === id
      && product.branches.includes(branch) && !unavailable.includes(id)
      && Number.isFinite(product.price) && product.price >= 0));
    return products.every(Boolean) ? products : [];
  }, [localizedProducts, branch, loading, unavailable,offerDisplay]);
  const breakfastOfferProduct = useMemo(() => offerDisplay["croissant-cappuccino"].visible?localizedProducts.find(product =>
    product.id === "4cf13bd6-975c-4123-b944-474944a95af2" && product.branches.includes(branch)
    && !unavailable.includes(product.id) && Number.isFinite(product.price) && product.price >= 0):undefined,
    [localizedProducts, branch, unavailable,offerDisplay]);
  const categories = useMemo(() => {
    const present = [...new Set(scheduledProducts.filter((p) => p.branches.includes(branch)).map((p) => p.category))];
    const baseline = cartOnly ? present : present.sort((a,b)=>contextualRank(a,contextualCategoryOrder)-contextualRank(b,contextualCategoryOrder));
    const grouped = cartOnly ? baseline : [...baseline.filter(name=>!isExtraCategory({category:name})),...baseline.filter(name=>isExtraCategory({category:name}))];
    return ["Все",...qrOrderCategories(grouped,displaySchedule,scheduleSlot)];
  }, [scheduledProducts,branch,contextualCategoryOrder,cartOnly,displaySchedule,scheduleSlot]);
  const activeCategory=categories.includes(category)?category:"Все";
  // Keep the saved category across network errors and time-of-day hiding.
  // If it is no longer available, show the default, without changing the saved choice.

  useEffect(()=>{
    if(selectedProduct&&productDisplay.get(selectedProduct.id)?.visible===false){
      window.clearTimeout(productCloseTimerRef.current);
      setSelectedProduct(null);setIsProductClosing(false);setDesignPhoto(null);
    }
  },[selectedProduct,productDisplay]);
  const availableProducts = useMemo(() => {
    const ordered=qrBuilderApplyOrder(localizedProducts.filter((product) => {
    const branchMatch = product.branches.includes(branch);
    const categoryMatch = activeCategory === "Все" || product.category === activeCategory;
    return branchMatch && categoryMatch;
  }).sort((a, b) => {
    if (activeCategory === "Все" && isNewProduct(a) !== isNewProduct(b)) return isNewProduct(a) ? -1 : 1;
    if (a.bc4Projected && b.bc4Projected) return 0; // source placement order is authoritative
    const aProductRank = productMomentRank(a, mealMoment);
    const bProductRank = productMomentRank(b, mealMoment);
    // "All" starts with the agreed time-specific dishes, not a database category.
    if (activeCategory === "Все" && aProductRank !== bProductRank && (aProductRank < 999 || bProductRank < 999)) {
      return aProductRank - bProductRank;
    }
    const categoryDifference = contextualRank(a.category, contextualCategoryOrder) - contextualRank(b.category, contextualCategoryOrder);
    if (categoryDifference) return categoryDifference;
    if (activeCategory === "Все") {
      const aPenalty = (isBottledOrPackagedDrink(a) ? 2000 : 0) + (isLowPriorityDrink(a) ? 1000 : 0);
      const bPenalty = (isBottledOrPackagedDrink(b) ? 2000 : 0) + (isLowPriorityDrink(b) ? 1000 : 0);
      if (aPenalty !== bPenalty) return aPenalty - bPenalty;
    }
    return aProductRank - bProductRank;
  }), builderLive);
    const categoryRank=qrHasExplicitCategoryOrder(displaySchedule)?new Map(categories.slice(1).map((id,i)=>[id,i])):null;
    return ordered.sort((a,b)=>{
      const av=productDisplay.get(a.id),bv=productDisplay.get(b.id);
      if(activeCategory==="Все"){
        if(categoryRank){
          const diff=(categoryRank.get(a.category)??Infinity)-(categoryRank.get(b.category)??Infinity);
          if(diff) return diff;
        } else if(av.categoryPlacement!==bv.categoryPlacement) return av.categoryPlacement-bv.categoryPlacement;
      }
      return av.itemPriority===bv.itemPriority?0:av.itemPriority-bv.itemPriority;
    });
  }, [localizedProducts, branch, activeCategory, mealMoment, contextualCategoryOrder,builderLive,productDisplay,displaySchedule,categories]);
  const cartTotal = cartOnly ? cart.reduce((sum, item) => sum + item.unitCents * item.qty, 0) / 100 : cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const coffeeLayers = qrCoffeePhotoLayersFor(branch,selectedProduct);
  const photoLayers = coffeeLayers?.source || qrTruffleLayersFor(branch,selectedProduct);
  const bc4ModalLine = selectedProduct?.bc5Bowl ? bowlLine(selectedProduct,bowlCounts,language,true) : selectedBC4(selectedProduct, bc4Variant);
  const hasPaidBC4Item = cart.some(item => item.bc4Projected && !item.addon);
  const categoriesLabel = language === "ru" ? "Категории" : language === "az" ? "Kateqoriyalar" : "Categories";
  const categoryText = (name) => {
    const label = qrBuilderText(builderLive?.categories?.[name]?.names,language) || (cartOnly ? products.find(p=>p.category===name)?.categoryNames?.[language] : undefined) || localizeCategory(name, language) || categoryTranslations[language][name] || categoryLabel(name);
    const locale=qrMenuDisplayLocale(label,language);
    const lower=label.toLocaleLowerCase(locale);
    return lower.replace(/^([^\p{L}]*)(\p{L})/u, (_,prefix,letter)=>prefix+letter.toLocaleUpperCase(locale));
  };
  const shownPrice = (p) => p.bc4Projected ? (p.addon ? bc4Labels.addon : p.price !== null ? money(p.price) : p.variants.length ? bc4Labels.choose : bc4Labels.pending) : money(p.price);
  const modalPurchasePrice = selectedProduct && (cartOnly ? bc4ModalLine ? money(bc4ModalLine.unitCents * modalQuantity / 100) : shownPrice(selectedProduct) : money(selectedProduct.price * modalQuantity));
  const ordered = useMemo(() => (order?.items || []).map((item) => ({ ...normalizeProduct(item, branch), qty: Number(item.quantity || item.qty || 1) })), [order, branch]);
  const billTotal = Number(order?.total_amount ?? ordered.reduce((sum, item) => sum + item.price * item.qty, 0));
  const bonusUsed = Number(order?.bonus_reserved || 0);
  const payable = Number(order?.payable_amount ?? Math.max(0, billTotal - bonusUsed));
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const loyalty = Boolean(session && profile);
  const bonus = Number(profile?.available_bonus || 0);
  const lifetimeSpend = Number(profile?.lifetime_spend || 0);
  const visits = Number(profile?.visits || 0);
  const history = Array.isArray(profile?.history) ? profile.history : [];
  const paid = order?.status === "paid";
  const status = order?.status || "empty";
  const maxBonus = Math.max(0, Math.min(bonus, cartTotal * 0.3));
  const tierProgress = Math.min(100, lifetimeSpend / 2e3 * 100);
  const weatherOffer = useMemo(() => {
    if (!weather) return null;
    const rainy = weather.precipitation >= 1 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95].includes(weather.weatherCode);
    const hot = weather.maxTemperature >= 30 || weather.apparentTemperature >= 31;
    const windy = weather.windSpeed >= 9 || weather.windGust >= 14;
    const cool = weather.maxTemperature <= 17;
    const cloudy = [2, 3, 45, 48].includes(weather.weatherCode);
    if (rainy) return {
      kind: "rainy",
      title: "\u0421\u0435\u0433\u043E\u0434\u043D\u044F \u0432 \u0411\u0430\u043A\u0443 \u0434\u043E\u0436\u0434\u044C",
      text: `\u041E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u0434\u043E ${weather.precipitation.toFixed(1)} \u043C\u043C \u043E\u0441\u0430\u0434\u043A\u043E\u0432. \u0422\u0435\u043C\u043F\u0435\u0440\u0430\u0442\u0443\u0440\u0430 \u043E\u043A\u043E\u043B\u043E ${Math.round(weather.temperature)}\xB0.`
    };
    if (windy) return {
      kind: "windy",
      title: "\u0421\u0435\u0433\u043E\u0434\u043D\u044F \u0432 \u0411\u0430\u043A\u0443 \u0432\u0435\u0442\u0440\u0435\u043D\u043E",
      text: `\u041F\u043E\u0440\u044B\u0432\u044B \u0434\u043E ${Math.round(weather.windGust)} \u043C/\u0441. \u041E\u0449\u0443\u0449\u0430\u0435\u0442\u0441\u044F \u043A\u0430\u043A ${Math.round(weather.apparentTemperature)}\xB0.`
    };
    if (hot) return {
      kind: "sunny",
      title: "\u0412 \u0411\u0430\u043A\u0443 \u0441\u0435\u0433\u043E\u0434\u043D\u044F \u0436\u0430\u0440\u043A\u043E",
      text: `\u0422\u0435\u043C\u043F\u0435\u0440\u0430\u0442\u0443\u0440\u0430 \u043F\u043E\u0434\u043D\u0438\u043C\u0435\u0442\u0441\u044F \u0434\u043E ${Math.round(weather.maxTemperature)}\xB0. \u0421\u0435\u0439\u0447\u0430\u0441 \u043E\u043A\u043E\u043B\u043E ${Math.round(weather.temperature)}\xB0.`
    };
    if (cool) return {
      kind: "cool",
      title: "\u0412 \u0411\u0430\u043A\u0443 \u0441\u0435\u0433\u043E\u0434\u043D\u044F \u043F\u0440\u043E\u0445\u043B\u0430\u0434\u043D\u043E",
      text: `\u041E\u043A\u043E\u043B\u043E ${Math.round(weather.temperature)}\xB0, \u043E\u0449\u0443\u0449\u0430\u0435\u0442\u0441\u044F \u043A\u0430\u043A ${Math.round(weather.apparentTemperature)}\xB0.`
    };
    if (cloudy) return {
      kind: "cloudy",
      title: "\u0421\u0435\u0433\u043E\u0434\u043D\u044F \u0432 \u0411\u0430\u043A\u0443 \u043F\u0430\u0441\u043C\u0443\u0440\u043D\u043E",
      text: `\u0421\u0435\u0439\u0447\u0430\u0441 \u043E\u043A\u043E\u043B\u043E ${Math.round(weather.temperature)}\xB0. \u041E\u0441\u0430\u0434\u043A\u0438 \u2014 ${weather.precipitation.toFixed(1)} \u043C\u043C.`
    };
    return {
      kind: "sunny",
      title: "\u041A\u043E\u043C\u0444\u043E\u0440\u0442\u043D\u0430\u044F \u043F\u043E\u0433\u043E\u0434\u0430 \u0432 \u0411\u0430\u043A\u0443",
      text: `\u0421\u0435\u0439\u0447\u0430\u0441 \u043E\u043A\u043E\u043B\u043E ${Math.round(weather.temperature)}\xB0, \u0431\u0435\u0437 \u0437\u0430\u043C\u0435\u0442\u043D\u044B\u0445 \u043E\u0441\u0430\u0434\u043A\u043E\u0432.`
    };
  }, [weather]);
  const mealRecommendation = useMemo(() => {
    const moment = getMealMoment(bakuHour);
    const momentMeta = {
      breakfast: {
        label: t.breakfastChoice,
        note: t.breakfastNote,
        keywords: /круас|завтрак|сырник|омлет|шакшук|капучин/i,
        ids: ["bc-001", "bc-003", "bc-005", "bc-008", "bc-064"]
      },
      lunch: {
        label: t.lunchChoice,
        note: t.lunchNote,
        keywords: /салат|хумус|пицц|бургер|наггет/i,
        ids: ["bc-020", "bc-012", "bc-038", "bc-033", "bc-021", "bc-039", "bc-034"]
      },
      dinner: {
        label: t.dinnerChoice,
        note: t.dinnerNote,
        keywords: /стейк|утк|тоннат|сырн.*тарел|рибай|meat lovers/i,
        ids: ["bc-022", "bc-047", "bc-016", "bc-045", "bc-037", "bc-024", "bc-046"]
      }
    };
    // getMealMoment returns evening/night after 18:00, while the evening menu recommendation is stored as dinner.
    // Always use the dinner metadata for both later day phases.
    const meta = momentMeta[moment] || momentMeta.dinner;
    const available = localizedProducts.filter((product2) => product2.branches.includes(branch) && !unavailable.includes(product2.id) && !isExtraCategory(product2));
    const availableById = new Map(available.map((product2) => [product2.id, product2]));
    const candidates = [
      ...available.filter((product2) => meta.keywords.test(`${product2.name} ${product2.category}`)),
      ...meta.ids.map((id) => availableById.get(id)).filter((product2) => Boolean(product2))
    ].filter((product2, index, list) => index === list.findIndex((item) => item.id === product2.id));
    if (!candidates.length) return null;
    const bakuDay = Number(new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Baku",
      day: "numeric"
    }).format(/* @__PURE__ */ new Date()));
    const product = candidates[(bakuDay + Math.floor(bakuHour / 2)) % candidates.length];
    return { moment, ...meta, product };
  }, [localizedProducts, bakuHour, branch, unavailable, t]);
  const smartRecommendations = useMemo(() => {
    const available = localizedProducts.filter((product) => product.branches.includes(branch) && !unavailable.includes(product.id) && !isWineOrProsecco(product) && !isExtraCategory(product) && !isBottledOrPackagedDrink(product));
    if (!available.length) return [];
    const moment = getMealMoment(bakuHour);
    const momentPatterns = {
      breakfast: /səhər|завтрак|breakfast|omlet|омлет|şakşuka|шакшук|sırnik|сырник|croissant|круас|qəhvə|кофе|coffee|cappucc|капуч/i,
      lunch: /salat|салат|salad|şorba|суп|soup|boul|боул|bowl|burger|бургер|pizza|пицц|hummus|хумус/i,
      dinner: /isti yemək|горяч|main dish|steak|стейк|ördək|утк|duck|pizza|пицц|salat|салат|salad/i
    };
    const weatherPatterns = {
      sunny: /limonad|лимонад|lemonade|soyuq qəhvə|холодн.*кофе|cold coffee|ice tea|iced tea|buzlu çay|salat|салат|salad/i,
      windy: /qəhvə|кофе|coffee|cappucc|капуч|latte|латте|çay|чай|tea|şorba|суп|soup/i,
      rainy: /qəhvə|кофе|coffee|cappucc|капуч|latte|латте|çay|чай|tea|şorba|суп|soup|desert|десерт|dessert/i,
      cool: /qəhvə|кофе|coffee|cappucc|капуч|latte|латте|çay|чай|tea|şorba|суп|soup/i,
      cloudy: /qəhvə|кофе|coffee|çay|чай|tea|desert|десерт|dessert|salat|салат|salad/i
    };
    const weatherPattern = weatherPatterns[weatherOffer?.kind] || weatherPatterns.cloudy;
    const daySeed = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Baku", day: "numeric" }).format(new Date()));
    return available
      .map((product, index) => {
        const text = productSearchText(product);
        const timeMatch = (momentPatterns[moment] || momentPatterns.dinner).test(text);
        const weatherMatch = weatherPattern.test(text);
        const hasPhoto = Boolean(product.image);
        return { product, score: (timeMatch ? 5 : 0) + (weatherMatch ? 4 : 0) + (timeMatch && weatherMatch ? 4 : 0) + (hasPhoto ? 1 : 0), index };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || ((a.index + daySeed + bakuHour) % available.length) - ((b.index + daySeed + bakuHour) % available.length))
      .map((entry) => entry.product)
      .filter((product, index, list) => index === list.findIndex((item) => item.id === product.id))
      // This is a single contextual suggestion, not a catalogue carousel.
      .slice(0, 1);
  }, [localizedProducts, branch, unavailable, bakuHour, weatherOffer]);
  const contextualSpecialOffer = useMemo(() => {
    const product = smartRecommendations[0] || mealRecommendation?.product;
    if (!product) return null;
    const [eyebrow, description] = getContextualOfferCopy(language, mealMoment, weatherOffer?.kind || "clear", product);
    return { product, eyebrow, description };
  }, [smartRecommendations, mealRecommendation, language, mealMoment, weatherOffer]);
  const configuredDayOffer=useMemo(()=>qrBuilderOffer(localizedProducts,builderLive,unavailable,language),[localizedProducts,builderLive,unavailable,language]);
  const shownDayOffer=offerDisplay.opening.visible?(builderLive?.offer ? configuredDayOffer : (cartOnly ? null : contextualSpecialOffer)):null;
  useEffect(()=>{if(!shownDayOffer&&dayOfferPhase!=="hidden")setDayOfferPhase("hidden");},[shownDayOffer,dayOfferPhase]);
  useEffect(() => {
    if (screen !== "menu" || !shownDayOffer || dayOfferShownRef.current) return;
    dayOfferShownRef.current = true;
    setDayOfferPhase("visible");
  }, [screen, shownDayOffer]);
  useEffect(() => {
    if (dayOfferPhase !== "visible") return undefined;
    const timer = window.setTimeout(() => setDayOfferPhase("closing"), shownDayOffer?.duration || 5000);
    return () => window.clearTimeout(timer);
  }, [dayOfferPhase, shownDayOffer?.duration]);
  useEffect(() => {
    if (dayOfferPhase !== "closing") return undefined;
    const timer = window.setTimeout(() => setDayOfferPhase("hidden"), 520);
    return () => window.clearTimeout(timer);
  }, [dayOfferPhase]);
  const blockOfferPageScroll = !preview && dayOfferPhase !== "hidden" && Boolean(shownDayOffer);
  useEffect(() => {
    if (!blockOfferPageScroll) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setDayOfferPhase("closing");
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [blockOfferPageScroll]);
  const pairings = useMemo(() => {
    if (!selectedProduct || isExtraCategory(selectedProduct)) return [];
    const referenceProduct = resolveReferenceMenuProduct(selectedProduct);
    const selectedNames = new Set([
      selectedProduct.id,
      selectedProduct.name,
      selectedProduct.sourceName,
      selectedProduct.translationKey,
      referenceProduct?.ruName,
      ...Object.values(referenceProduct?.translations || {}).map((copy) => copy?.name)
    ].filter(Boolean).map(normalizeReferenceText));
    const matchesSelected = (row) => [
      row.product_id, row.product_name, row.source_product_id, row.source_product_name,
      row.menu_item_id, row.menu_item_name, row.from_product_id, row.from_product_name
    ].some((value) => selectedNames.has(normalizeReferenceText(value)));
    const findRecommendedProduct = (row) => {
      const candidates = [
        row.recommended_product_id, row.recommended_product_name, row.target_product_id,
        row.target_product_name, row.related_product_id, row.related_product_name,
        row.to_product_id, row.to_product_name
      ].filter(Boolean).map(normalizeReferenceText);
      return localizedProducts.find((product) => [
        product.id, product.name, product.sourceName, product.translationKey,
        resolveReferenceMenuProduct(product)?.ruName
      ].filter(Boolean).some((value) => candidates.includes(normalizeReferenceText(value))));
    };
    const explicitPairings = configuredRecommendations
      .filter(matchesSelected)
      .map(findRecommendedProduct)
      .filter((product) => product && product.id !== selectedProduct.id && product.branches.includes(branch) && !unavailable.includes(product.id) && !isExtraCategory(product))
      .filter((product, index, list) => index === list.findIndex((item) => item.id === product.id))
      .slice(0, 1);
    if (explicitPairings.length) return explicitPairings;
    const moment = getMealMoment(bakuHour);
    const preferred = pairingCategories[selectedProduct.category] || ["ЛИМОНАДЫ", "КОФЕ", "САЛАТЫ"];
    const adultVerified = isVerifiedAdult(profile);
    const pairingGroup = (product) => {
      if (isBurgerOrSandwich(product)) return "burger-or-sandwich";
      if (isDessert(product)) return "dessert";
      if (isCoffee(product)) return "coffee";
      if (isMainDish(product)) return "main-dish";
      return `category:${product.category}`;
    };
    const pairingRank = (product) => {
      if (isBurgerOrSandwich(selectedProduct)) {
        if (isIcedTea(product)) return 0;
        if (product.category === "ЛИМОНАДЫ") return 1;
        if (product.category === "ХОЛОДНЫЕ НАПИТКИ") return 2;
        return 999;
      }
      if (isDessert(selectedProduct)) {
        if (product.category === "КОФЕ") return 0;
        if (product.category === "ХОЛОДНЫЙ КОФЕ") return moment === "dinner" ? 2 : 1;
        if (product.category === "ЧАЙ") return 3;
        return 999;
      }
      if (isCoffee(selectedProduct)) return isDessert(product) ? 0 : 999;
      if (isMainDish(selectedProduct)) {
        if (moment === "dinner" && adultVerified && isWineOrProsecco(product)) return 0;
        if (product.category === "ЛИМОНАДЫ") return 1;
        if (product.category === "ХОЛОДНЫЕ НАПИТКИ") return 2;
        return 999;
      }
      const categoryIndex = preferred.indexOf(product.category);
      return categoryIndex < 0 ? 999 : categoryIndex;
    };
    const candidates = localizedProducts.filter(
      (product) => product.id !== selectedProduct.id && product.branches.includes(branch) && !unavailable.includes(product.id) && !isExtraCategory(product) && pairingRank(product) < 999
    ).sort((a, b) => pairingRank(a) - pairingRank(b) || b.rating - a.rating || String(a.id).localeCompare(String(b.id)));
    if (!candidates.length) {
      // A dish must never open with an empty recommendation area. Use the same
      // safe menu groups as BC1 when no saved mapping or specialised rule exists.
      return localizedProducts
        .filter((product) => product.id !== selectedProduct.id && product.branches.includes(branch) && !unavailable.includes(product.id) && !isExtraCategory(product) && !isWineOrProsecco(product))
        .filter((product) => ["ЛИМОНАДЫ", "ХОЛОДНЫЕ НАПИТКИ", "КОФЕ", "ЧАЙ", "ДЕСЕРТЫ"].includes(product.category))
        .sort((a, b) => b.rating - a.rating || String(a.id).localeCompare(String(b.id)))
        .slice(0, 1);
    }
    const sourceGroup = pairingGroup(selectedProduct);
    const sourceProducts = localizedProducts.filter(
      (product) => product.branches.includes(branch) && !unavailable.includes(product.id) && pairingGroup(product) === sourceGroup
    ).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const sourceIndex = Math.max(0, sourceProducts.findIndex((product) => product.id === selectedProduct.id));
    return Array.from({ length: Math.min(1, candidates.length) }, (_, offset) => candidates[(sourceIndex + offset) % candidates.length])
      .filter((product, index, list) => index === list.findIndex((item) => item.id === product.id));
  }, [localizedProducts, selectedProduct, branch, unavailable, bakuHour, profile, configuredRecommendations]);
  function flash(text) {
    setNotice(text);
    window.setTimeout(() => setNotice(""), 2400);
  }
  function changeQty(product, delta, explicitModalQuantity = false) {
    if (delta>0&&productDisplay.get(product.id)?.visible===false)return flash(t.stoppedNotice);
    if (unavailable.includes(product.id)) return flash(t.stoppedNotice);
    if (cartOnly) {
      if (!product.bc4Projected) return;
      if (!product.lineKey && (product.variants.length || product.bc5Bowl)) { if (delta>0) openProduct(product); return; }
      const line = product.bc5Bowl ? bowlLine(product,product.bowlCounts,language,true) : selectedBC4(product,product.variantId||"");
      if (!line) return flash(bc4Labels.pending);
      if (line.addon && delta>0 && !hasPaidBC4Item) return flash(bc4Labels.addonNeedsItem);
      setCart(current=>changeBC4Cart(current,line,delta));
      return;
    }
    setCart((current) => {
      const line = current.find((item) => item.id === product.id);
      if (branch === "BC1" && product.id === "4cf13bd6-975c-4123-b944-474944a95af2" && (line?.qty || 0) + delta > 99) return current;
      if (!line && delta > 0) return [...current, { ...product, qty: branch === "BC1" || explicitModalQuantity ? delta : 1 }];
      return current.map((item) => item.id === product.id ? { ...item, qty: item.qty + delta } : item).filter((item) => item.qty > 0);
    });
    if (delta > 0) {
      setLastAddedId(product.id);
      flash(`${product.name} — ${t.addedToOrder}`);
      window.setTimeout(() => setLastAddedId((current) => current === product.id ? null : current), 1200);
    }
  }
  function addSpecialOffer() {
    if (branch !== "BC1" || specialOfferProducts.length !== 2) return;
    setCart(current => {
      // One atomic update: either both real lines advance or neither does.
      if (specialOfferProducts.some(product => unavailable.includes(product.id)
        || (current.find(line => line.id === product.id)?.qty || 0) >= 99)) return current;
      const next = current.map(line => {
        const product = specialOfferProducts.find(item => item.id === line.id);
        return product ? { ...line, price: product.price, qty: line.qty + 1 } : line;
      });
      for (const product of specialOfferProducts) {
        if (!current.some(line => line.id === product.id)) next.push({ ...product, qty: 1 });
      }
      return next;
    });
  }
  function openProduct(product) {
    if (productDisplay.get(product.id)?.visible===false) return;
    if (approvedMenuDesign || branch === "BC1") {
      window.clearTimeout(productCloseTimerRef.current);
      if (!selectedProduct) productReturnFocusRef.current = document.activeElement;
    }
    setIsProductClosing(false);
    setBc4Variant(product.presetFirst?product.variants[0]?.id||"": "");
    setBowlCounts({});
    setSelectedProduct(product);
  }
  function requestCloseProduct() {
    if (!selectedProduct || isProductClosing) return;
    setIsProductClosing(true);
    const closeTimer = window.setTimeout(() => {
      setSelectedProduct(null);
      setIsProductClosing(false);
    }, 720);
    if (approvedMenuDesign || branch === "BC1") productCloseTimerRef.current = closeTimer;
  }
  function addSelectedProductToCart() {
    if (!selectedProduct || unavailable.includes(selectedProduct.id)) return;
    if (cartOnly) {
      if (isProductClosing || !bc4ModalLine || (bc4ModalLine.addon && !hasPaidBC4Item)) return;
      changeQty(bc4ModalLine, modalQuantity);
      requestCloseProduct();
      return;
    }
    const existingQuantity = cart.find((line) => line.id === selectedProduct.id)?.qty || 0;
    const delta = modalQuantity - existingQuantity;
    if (delta !== 0) changeQty(selectedProduct, delta, approvedMenuDesign);
    requestCloseProduct();
  }
  async function loadProfile() {
    const { data, error } = await supabase.rpc("qr_get_my_loyalty");
    if (!error) setProfile(Array.isArray(data) ? data[0] || null : data || null);
  }
  async function refreshOrder(token = order?.public_token) {
    if (!token) return;
    const { data, error } = await supabase.rpc("qr_get_order", { p_public_token: token });
    if (!error && data) setOrder(Array.isArray(data) ? data[0] || null : data);
  }
  async function sendOrder() {
    if (preview || isIndependent || cartOnly || branch === "BC4" || !cart.length || busy) return;
    if (!table) return flash(t.scanTable);
    setBusy(true);
    const { data, error } = await supabase.rpc("qr_create_order", {
      p_branch_code: branch,
      p_table_code: table,
      p_items: cart.map((line) => ({ menu_item_id: line.id, quantity: line.qty, option_name: line.option_name || null, note: line.note || null })),
      p_bonus_requested: Number(bonusRequest || 0)
    });
    setBusy(false);
    if (error) return flash(error.message);
    const created = Array.isArray(data) ? data[0] : data;
    setOrder(created);
    setCart([]);
    setBonusRequest(0);
    setScreen("bill");
    if (created?.public_token) sessionStorage.setItem(`rms-order:${branch}:${table}`, created.public_token);
    flash("\u0417\u0430\u043A\u0430\u0437 \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D");
  }
  function applyBonus() {
    if (!loyalty || !cartTotal) return;
    setBonusRequest(maxBonus);
    flash(`\u0414\u043B\u044F \u0437\u0430\u043A\u0430\u0437\u0430 \u0431\u0443\u0434\u0435\u0442 \u0437\u0430\u043F\u0440\u043E\u0448\u0435\u043D\u043E ${money(maxBonus)} \u0431\u043E\u043D\u0443\u0441\u043E\u0432`);
  }
  function cancelBonus() {
    setBonusRequest(0);
    flash("\u0421\u043F\u0438\u0441\u0430\u043D\u0438\u0435 \u0431\u043E\u043D\u0443\u0441\u043E\u0432 \u043E\u0442\u043C\u0435\u043D\u0435\u043D\u043E");
  }
  async function sendOtp() {
    const normalized = phone.replace(/\s+/g, "");
    if (!/^\+994\d{9}$/.test(normalized)) return flash("\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u043D\u043E\u043C\u0435\u0440 \u0432 \u0444\u043E\u0440\u043C\u0430\u0442\u0435 +994XXXXXXXXX");
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: normalized });
    setBusy(false);
    if (error) return flash(error.message);
    setOtpSent(true);
    flash("\u041A\u043E\u0434 \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D");
  }
  async function verifyOtp() {
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ phone: phone.replace(/\s+/g, ""), token: otp, type: "sms" });
    setBusy(false);
    if (error) return flash("\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0438\u043B\u0438 \u043F\u0440\u043E\u0441\u0440\u043E\u0447\u0435\u043D\u043D\u044B\u0439 \u043A\u043E\u0434");
    setOtpSent(false);
    setOtp("");
    await loadProfile();
    flash("\u0412\u0445\u043E\u0434 \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D");
  }
  async function callWaiter(kind = "waiter") {
    if(isIndependent||preview)return;
    const { error } = await supabase.rpc("qr_create_waiter_call", {
      p_branch_code: branch,
      p_table_code: table,
      p_call_type: kind,
      p_order_token: order?.public_token || null
    });
    flash(error ? error.message : kind === "payment" ? "\u0417\u0430\u043F\u0440\u043E\u0441 \u043E\u043F\u043B\u0430\u0442\u044B \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D" : "\u041E\u0444\u0438\u0446\u0438\u0430\u043D\u0442 \u0432\u044B\u0437\u0432\u0430\u043D");
  }
  function startNewVisit() {
    setCart([]);
    setOrder(null);
    setBonusRequest(0);
    sessionStorage.removeItem(`rms-order:${branch}:${table}`);
    setScreen("menu");
    flash("\u041D\u043E\u0432\u044B\u0439 \u0432\u0438\u0437\u0438\u0442 \u043E\u0442\u043A\u0440\u044B\u0442");
  }
  const atmosphere = weatherOffer?.kind ?? "clear";
  // BC1 keeps its daytime palette; the real phase still drives weather and motion.
  const visualThemePhase = branch === "BC1" ? "day" : dayPhase;
  const currentWeather = currentWeatherPresentation(weather, weatherStatus, language, dayPhase === "night");
  const weatherTitle = branch === "BC1" ? currentWeather.label : (dayPhase === "night" ? nightWeatherTitles : weatherTitles)[language][atmosphere];
  const hasTableContext = Boolean(table);
  const recommendationQty = mealRecommendation ? cart.find((line) => line.id === mealRecommendation.product.id)?.qty || 0 : 0;
  const bc1Browse = (approvedMenuDesign || branch === "BC1") && screen === "menu";
  function navigateBc1(next) {
    if(preview){setScreen(next);return;}
    if (screen === "menu") browseScrollRef.current = window.scrollY;
    setScreen(next);
    window.requestAnimationFrame(() => window.scrollTo({ top: next === "menu" ? browseScrollRef.current : 0, behavior: "instant" }));
  }
  const prefsText = menuDesignText[language] || menuDesignText.en;
  const fixedGuestNavigation = approvedMenuDesign || bc1Browse;
  const navigation = <nav className={`main-nav${fixedGuestNavigation ? " bc1-browse-nav" : ""}${cartOnly ? " bc4-preview-nav" : ""}`} aria-label="Разделы QR Menu">
        {[
    ["menu", t.menu],
    ["cart", `${t.cart}${cartCount ? ` \xB7 ${cartCount}` : ""}`],
    ...(!cartOnly ? [["bill", t.bill], ["loyalty", "Loyalty"]] : []),
    ["info", t.info],
    ...(approvedMenuDesign ? [["settings", prefsText.title]] : [])
  ].map(([id, label]) => <button
    key={id}
    className={screen === id ? "active" : ""}
    aria-current={screen === id ? "page" : undefined}
    onClick={() => approvedMenuDesign || branch === "BC1" ? navigateBc1(id) : setScreen(id)}
  >{fixedGuestNavigation && React.createElement(qrGuestIcons[id], { size: 20, "aria-hidden": true })}{label}</button>)}
      </nav>;
  return <main data-bc5-menu={bc5Appearance ? "true" : undefined} data-qr-extra-preview={preview?"true":undefined} data-independent-qr={isIndependent?"true":undefined} data-approved-qr-design={approvedMenuDesign ? "true" : undefined} data-bc1-browse={fixedGuestNavigation ? screen : undefined} data-motion-phase={branch === "BC1" ? dayPhase : undefined} className={`app-shell theme-${visualThemePhase} weather-theme-${atmosphere} menu-view-${menuView} menu-background-${backgroundTheme}`}>
      <header className={`hero qr-premium-hero${approvedMenuDesign || branch === "BC1" ? " qr-header-graphite-glass" : ""}${winterHeader ? " qr-bc5-winter" : ""}${winterHeader&&winterHeroImage ? " qr-bc5-winter-featured" : ""}`}>
        {winterHeader ? <div className="qr-winter-art" aria-hidden="true">{winterHeroImage&&<ProgressiveMenuPhoto mode="hero" className="qr-winter-featured-image" src={winterHeroImage} alt="" />}</div> : <div className="hero-sky" aria-hidden="true">
          {weatherOffer && <WeatherVisual kind={weatherOffer.kind} phase={dayPhase} />}
        </div>}
        <div className="hero-topline">
          <div className="brand-mark">{isIndependent?branchName:<>BARISTA<span>&amp;</span>CHEF</>}</div>
          <div className="language-switch" role="group" aria-label="Language selection">
            <button className={language === "az" ? "active" : ""} onClick={() => setLanguage("az")}>AZ</button>
            <button className={language === "ru" ? "active" : ""} onClick={() => setLanguage("ru")}>RU</button>
            <button className={language === "en" ? "active" : ""} onClick={() => setLanguage("en")}>EN</button>
          </div>
        </div>
        <div className="hero-reference-copy">
          {!approvedMenuDesign && <div className="hero-reference-kicker">{t.quote}</div>}
          {winterHeader && <div className="qr-winter-brand">{isIndependent?branchName:"BARISTA & CHEF"}</div>}
          <div className="hero-reference-title">{winterHeader ? featuredWinter ? featuredWinter.full !== undefined ? <span style={{whiteSpace:'pre-wrap'}}>{featuredWinter.full}</span> : <>{featuredWinter.first}<br />{featuredWinter.second}</> : isIndependent?t.menu:<>
            {language === "ru" ? <>Согреваем зиму<br />с глинтвейном</> : language === "en" ? <>Warm up this winter<br />with mulled wine</> : <>Glintveynlə<br />qışı isidək</>}
          </> : (t.quoteLines?.[new Date().getDate() % t.quoteLines.length] || "У дня должен быть вкус.")}</div>
          </div>

<div className="hero-reference-weather" aria-label={weatherTitle}>
          <span className="hero-reference-cloud" aria-hidden="true">{branch === "BC1" ? currentWeather.icon : "☁"}</span>
          <strong>{weather ? `${Math.round(weather.temperature)}°` : branch === "BC1" ? "—" : "18°"}</strong>
          <i />
          <span>Baku · {weatherTitle}{approvedMenuDesign && Number.isFinite(weather?.maxTemperature) && <small className="review-weather-forecast">
            {language==="ru"?"Днём до":language==="az"?"Gün ərzində":"Today up to"} {Math.round(weather.maxTemperature)}°
          </small>}</span>
        </div>
      </header>

      {!fixedGuestNavigation && navigation}

      {bc1Browse && branch === "BC1" && <BC1SpecialOffer language={language} formatPrice={money} onOpen={openProduct} offers={[
        ...(specialOfferProducts.length === 2 ? [{ id: "williams-pineapple", products: specialOfferProducts, onAdd: addSpecialOffer,
          addDisabled: specialOfferProducts.some(product => (cart.find(line => line.id === product.id)?.qty || 0) >= 99) }] : []),
        ...(breakfastOfferProduct ? [{ id: "croissant-cappuccino", products: [breakfastOfferProduct], image: breakfastOfferProduct.image }] : [])
      ].sort((a,b)=>(offerDisplay[a.id]?.priority??1000)-(offerDisplay[b.id]?.priority??1000))} />}

      {screen === "menu" && <section className={`content${approvedMenuDesign || branch === "BC1" ? " bc1-catalog" : ""}`}>
          <div className="menu-toolbar">
            <button type="button" className="qr-category-open" aria-label={categoriesLabel} title={categoriesLabel}
              aria-haspopup="dialog" aria-controls="qr-category-sheet" onClick={() => categoryDialog.current?.showModal()}>
              <List size={22} aria-hidden="true" />
            </button>
            <dialog id="qr-category-sheet" ref={categoryDialog} className="qr-category-sheet" aria-labelledby="qr-category-sheet-title"
              onClick={event=>{if(event.target===event.currentTarget) event.currentTarget.close();}}>
              <div className="qr-category-sheet-inner">
                <header><h2 id="qr-category-sheet-title">{categoriesLabel}</h2>
                  <button type="button" aria-label={t.close} onClick={()=>categoryDialog.current.close()}><X size={20} aria-hidden="true" /></button>
                </header>
                <div className="qr-category-choices">
                  {categories.map(name=><button type="button" key={name} aria-pressed={activeCategory===name}
                    onClick={()=>{setCategory(name);categoryDialog.current.close();}}>{categoryText(name)}</button>)}
                </div>
              </div>
            </dialog>
            <div className="categories">
              {categories.slice(1).map((name) => <button type="button" className={activeCategory === name ? "active" : ""} key={name} aria-pressed={activeCategory === name} onClick={() => setCategory(name)}>{categoryText(name)}</button>)}
            </div>
          </div>
          <div className="product-grid">
            {availableProducts.map((product) => {
    const isStopped = unavailable.includes(product.id);
    const qty = product.bc4Projected && product.variants.length ? 0 : cart.find((line) => line.id === product.id)?.qty || 0;
    const tags = tagsForProduct(product, product.menuBuilderTags ?? productTags[product.id]);
    return <article className={`product-card ${isStopped ? "stopped" : ""}`} key={product.id}>
                  <button className="food-photo" style={photoStyle(product)} type="button" onClick={() => openProduct(product)} aria-describedby={tags.length ? `qr-tags-${product.id}` : undefined} aria-label={`${t.openPhoto}: ${product.name}`}>
                    {product.image ? <ProgressiveMenuPhoto backdrop className={photoClass(product)} src={product.image} alt={product.name} loading="lazy" onError={useRecoveredImageFallback} /> : <span className="photo-placeholder">{isIndependent?"QR":"B&C"}</span>}
                    {product.image && <span className="zoom-hint">{t.zoom}</span>}
                    {tags.length > 0 && <span className="qr-product-tags" id={`qr-tags-${product.id}`}>
                      {tags.map(tag => <QRPaperTag key={tag} code={tag}/>)}
                    </span>}
                    {isStopped && <b>{t.unavailable}</b>}
                  </button>
                  <div className="product-body">
                    <div className="product-title"><h3>{qrMenuTitle(product.name, language)}</h3>{ratingEnabled&&<QRDishScore value={dishScores?.get(String(product.id))} language={language}/>}</div>
                    {product.description && <p className="qr-card-description">{product.description}</p>}
                    {product.options.length > 0 && <div className="product-options">{product.options.map((option) => <small key={option}>{option}</small>)}</div>}
                    <div className="product-footer">
                      <strong>{shownPrice(product)}</strong>
                      {qty ? <div className="stepper"><button className="qty-minus" onClick={() => changeQty(product, -1)} aria-label={`− ${product.name}`} /><b>{qty}</b><button className="qty-plus" onClick={() => changeQty(product, 1)} aria-label={`+ ${product.name}`} /></div> : <button className="add" disabled={isStopped || (product.bc4Projected && (!product.variants.length && product.price===null || product.addon && !hasPaidBC4Item))} onClick={() => changeQty(product, 1)} aria-label={`${t.add}: ${product.name}`}>
                          <b>{t.add}</b><span aria-hidden="true">+</span>
                        </button>}
                    </div>
                  </div>
                </article>;
  })}
          </div>
        </section>}

      {fixedGuestNavigation && navigation}

      {notice && <div className="toast">{notice}</div>}

      {screen === "cart" && <section className="narrow content">
          <span className="eyebrow">{cartOnly ? bc4Labels.cart : t.beforeSending}</span><h2>{cartOnly ? t.cart : t.yourOrder}</h2>
          {!cart.length ? <Empty icon="🛒" title={t.emptyCart} text={t.emptyCartText} actionLabel={t.goToMenu} action={() => setScreen("menu")} /> : <>
              <div className="line-list">{cart.map((line) => <OrderLine key={line.lineKey || line.id} line={line} controls onMinus={() => changeQty(line, -1)} onPlus={() => changeQty(line, 1)} />)}</div>
              {!cartOnly && loyalty && <div className="bonus-reserved"><span>{bonusRequest > 0 ? "Запрошено бонусов" : `Доступно · до ${money(maxBonus)}`}</span><b>{bonusRequest > 0 ? money(bonusRequest) : money(bonus)}</b></div>}
              {!cartOnly && loyalty && <button className="outline-button full" onClick={bonusRequest > 0 ? cancelBonus : applyBonus}>{bonusRequest > 0 ? "Не использовать бонусы" : "Использовать бонусы · до 30%"}</button>}
              <div className="total-card"><span>{t.total}</span><b>{money(cartTotal)}</b></div>
              {!cartOnly && <button className="primary-button" disabled={busy} onClick={sendOrder}>{busy ? t.sending : t.sendOrder}</button>}
            </>}
        </section>}

      {screen === "bill" && <section className="narrow content">
          <div className="section-heading"><div><span className="eyebrow">Стол {table}</span><h2>Ваш счёт</h2></div>{status !== "empty" && <StatusBadge status={status} />}</div>
          {!ordered.length ? <Empty icon="🧾" title="Открытого счёта нет" text="После отправки заказа здесь появятся позиции и статус кухни." action={() => setScreen("menu")} /> : <>
              <div className="line-list">{ordered.map((line) => <OrderLine key={line.id} line={line} />)}</div>
              {bonusUsed > 0 && <div className="discount-row"><span>Оплата бонусами</span><b>− {money(bonusUsed)}</b></div>}
              <div className="total-card"><span>К оплате</span><b>{money(payable)}</b></div>
              {paid ? <div className="payment-success">
                  <span className="success-icon">✓</span>
                  <div>
                    <b>Оплата подтверждена</b>
                    <p>Оплачено {money(payable)}{bonusUsed > 0 ? ` + ${money(bonusUsed)} бонусами` : ""}</p>
                    {loyalty && <small>Cashback начислен только на сумму, оплаченную деньгами.</small>}
                  </div>
                </div> : <>
                  <div className="bill-actions">
                    <button className="primary-button" onClick={() => callWaiter("payment")}>Попросить счёт</button>
                  </div>
                </>}
              {paid && <button className="outline-button full" onClick={startNewVisit}>Начать новый визит</button>}
              {!paid && <p className="safe-note">Статус оплаты появится только после подтверждения сотрудником.</p>}
            </>}
        </section>}

      {screen === "loyalty" && <section className="narrow content">
          <span className="eyebrow">RMS Loyalty</span><h2>Ваша карта</h2>
          {!loyalty ? <div className="loyalty-login">
              <div className="loyalty-symbol">R</div>
              <h3>{otpSent ? "Введите код из SMS" : "Войдите по номеру телефона"}</h3>
              <p>{otpSent ? "Код действует ограниченное время." : "Покажем баланс, историю и персональный QR-код."}</p>
              {!otpSent ? <><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+994 50 000 00 00" /><button className="primary-button" disabled={busy} onClick={sendOtp}>Получить код</button></> : <><input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="Код из SMS" inputMode="numeric" /><button className="primary-button" disabled={busy} onClick={verifyOtp}>Войти</button></>}
            </div> : <>
              <div className="loyalty-card">
                <div><span>RMS PRO</span><small>LOYALTY</small></div>
                <div className="bonus"><small>ДОСТУПНО БОНУСОВ</small><b>{money(bonus)}</b></div>
                <div className="card-bottom"><span>{profile?.member_code || "RMS MEMBER"}</span><span>{profile?.tier_name || "GOLD"}</span></div>
              </div>
              <div className="loyalty-stats">
                <article><small>УРОВЕНЬ</small><b>{profile?.tier_name || (lifetimeSpend >= 2e3 ? "Platinum" : "Gold")}</b><span>{lifetimeSpend >= 2e3 ? "максимальный уровень" : `${money(Math.max(0, 2e3 - lifetimeSpend))} до Platinum`}</span></article>
                <article><small>ВИЗИТОВ</small><b>{visits}</b><span>за всё время</span></article>
                <article><small>CASHBACK</small><b>5%</b><span>с оплаченной суммы</span></article>
              </div>
              <div className="tier-progress">
                <div><span>Gold</span><b>Platinum · 2 000 ₼</b></div>
                <i><span style={{ width: `${tierProgress}%` }} /></i>
                <small>Учтено покупок: {money(lifetimeSpend)}</small>
              </div>
              {bonusUsed > 0 && !paid && <div className="bonus-reserved">
                  <span>Зарезервировано для текущего счёта</span>
                  <b>{money(bonusUsed)}</b>
                </div>}
              <div className="qr-token"><div className="qr-fake" aria-label="QR-код участника">{Array.from({ length: 49 }).map((_, i) => <i key={i} className={(i * 7 + i % 3) % 4 ? "on" : ""} />)}</div><div><b>QR для официанта</b><p>{profile?.member_code || "Персональный токен Loyalty"}</p></div></div>
              <div className="loyalty-rules">
                <article><span>01</span><div><b>Начисление</b><p>5% только с суммы, фактически оплаченной деньгами.</p></div></article>
                <article><span>02</span><div><b>Списание</b><p>До 30% счёта, без повторного использования в одном чеке.</p></div></article>
                <article><span>03</span><div><b>Защита</b><p>Начисление происходит один раз после подтверждения оплаты.</p></div></article>
              </div>
              <div className="history-heading"><div><span className="eyebrow">Операции</span><h3>История бонусов</h3></div><small>{history.length} записей</small></div>
              <div className="loyalty-history">
                {history.map((entry) => <article key={entry.id}>
                    <span className={`history-icon ${entry.kind}`}>{entry.kind === "redeem" ? "\u2212" : "+"}</span>
                    <div><b>{entry.title || entry.description}</b><small>{entry.detail || (entry.created_at ? new Date(entry.created_at).toLocaleDateString("ru-RU") : "")}</small></div>
                    <strong className={entry.amount < 0 ? "negative" : ""}>{entry.amount > 0 ? "+" : ""}{money(entry.amount)}</strong>
                  </article>)}
              </div>
              <button className="outline-button full" onClick={() => supabase.auth.signOut()}>Выйти</button>
            </>}
        </section>}

      {approvedMenuDesign && screen === "settings" && <ApprovedMenuSettings prefs={approvedPrefs} text={prefsText} onBack={()=>navigateBc1("menu")} />}
      {screen === "info" && <section className="narrow content">
          {approvedMenuDesign && <small>{language==="ru"?"Данные о погоде:":language==="az"?"Hava məlumatı:":"Weather data:"} <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · {language==="ru"?"Температура округлена":language==="az"?"Temperatur yuvarlaqlaşdırılıb":"Temperature rounded"}</small>}
          <span className="eyebrow">{branchName}</span><h2>{t.information}</h2>
          <div className="info-grid">
            {customVenueInfo&&<QRExtraGuestInfo name={branchName} info={builderLive?.venue_info} language={language} t={t} WifiQr={WifiQr}/>}
            {!customVenueInfo&&<article><span>◷</span><div><b>{t.hours}</b><p>{t.schedule}<br />{t.sunday}</p></div></article>}
            {!customVenueInfo&&!preview&&<article className="wifi-info-card"><span>⌁</span><div><b>{t.wifi}</b><div className="wifi-details">{branchInfo?.wifi_password ? <><div className="wifi-credentials"><p><small>SSID</small><strong>{branchInfo?.wifi_name || "Wi‑Fi"}</strong></p><p><small>Пароль</small><strong>{branchInfo.wifi_password}</strong></p></div><WifiQr ssid={branchInfo?.wifi_name || "Wi‑Fi"} password={branchInfo.wifi_password} /></> : <p>Пароль Wi‑Fi пока не задан в настройках QR Menu.</p>}</div></div></article>}
            {!customVenueInfo&&<article><span>◎</span><div><b>{t.branch}</b><p>{branchName}</p></div></article>}
            {!customVenueInfo&&<article><span>◌</span><div><b>{t.social}</b><p><a href="https://instagram.com/baristachefaz" target="_blank" rel="noreferrer">@baristachefaz</a></p></div></article>}
          </div>
          {!isIndependent&&!preview&&<button className="primary-button" onClick={() => callWaiter("waiter")}>{t.waiter}</button>}
        </section>}

      {selectedProduct && <div ref={productModalRef} className={`product-modal${approvedMenuDesign || branch === "BC1" ? " bc1-product-detail" : ""} ${isProductClosing ? "is-closing" : ""}`} role="dialog" aria-modal={!preview} aria-label={selectedProduct.name}>
          {(approvedMenuDesign || branch === "BC1") && <button className="modal-close" onClick={requestCloseProduct} aria-label={t.close}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m14 5-7 7 7 7M7 12h14" /></svg></button>}
          <article ref={productModalCardRef} className={`product-modal-card ${isProductClosing ? "is-closing" : ""}`} key={selectedProduct.id}>
            <div className="modal-photo" style={photoStyle(selectedProduct)}>
              {selectedProduct.image ? <ProgressiveMenuPhoto mode="detail" backdrop className={photoClass(selectedProduct)} src={selectedProduct.image} alt={selectedProduct.name} onError={useRecoveredImageFallback} /> : <span className="photo-placeholder">{isIndependent?"QR":"B&C"}</span>}
              {approvedMenuDesign && photoLayers && typeof HTMLDialogElement !== "undefined" && typeof HTMLDialogElement.prototype.showModal === "function" && <QRTrufflePhotoLayers
                language={language} coffee={Boolean(coffeeLayers)} disabled={isProductClosing} onOpen={trigger=>setDesignPhoto({
                  source:photoLayers,label:selectedProduct.name,coffeeCutaway:coffeeLayers?.drink,trigger,fit:"contain"
                })} />}
              {approvedMenuDesign && selectedProduct.image && typeof HTMLDialogElement !== "undefined" && typeof HTMLDialogElement.prototype.showModal === "function" && <button type="button" className="review-photo-open" disabled={isProductClosing}
                aria-label={language==="ru"?"Открыть фото на весь экран":language==="az"?"Şəkli tam ekranda aç":"View photo full screen"}
                onClick={event=>{
                  const trigger=event.currentTarget;
                  const photo=trigger.parentElement.querySelector("img");
                  const url=photo?.currentSrc || photo?.src;
                  if(url && photo.naturalWidth) setDesignPhoto({url, source:selectedProduct.image,label:selectedProduct.name,trigger});
                }} />}
              {!approvedMenuDesign && branch !== "BC1" && <button className="modal-close" onClick={requestCloseProduct} aria-label={t.close}>×</button>}
            </div>
            <div className="modal-content">
              <span className="modal-category">{categoryText(selectedProduct.category)}</span>
              <h2>{qrMenuTitle(selectedProduct.name, language)}</h2>
              <strong className="modal-price">{bc4ModalLine && selectedProduct.variants.length ? money(bc4ModalLine.price) : shownPrice(selectedProduct)}</strong>
              {selectedProduct.description && <p>{selectedProduct.description}</p>}
              {(approvedMenuDesign || branch === "BC1") && <BC1ProductFacts language={language} compact={isBC5Truffle(branch,selectedProduct.id) || isLemonButterChicken(branch,selectedProduct.id)} facts={productFactsForLocale(qrProductFacts(builderLive,branch,selectedProduct.id),language)} />}
              {selectedProduct.bc4Projected && selectedProduct.variants.length>0 && <div className="modal-options"><select aria-label={bc4Labels.choose} value={bc4Variant} onChange={event=>setBc4Variant(event.target.value)}>
                <option value="">{bc4Labels.choose}</option>{selectedProduct.variants.map(option=><option key={option.id} value={option.id} disabled={option.cents===null}>{option.label}{option.cents===null?"":` · ${money(option.cents/100)}`}</option>)}
              </select></div>}
              {selectedProduct.bc5Bowl && <fieldset className="modal-options bc5-bowl-choices">
    <legend>{language==="ru"?"Выбор добавки":language==="en"?"Choice of Add-On":"Əlavə seçimi"}</legend>
    {bowlOptions.map(o=>{const label=o.labels[language]||o.labels.ru;const n=bowlCounts[o.id]||0;
      return <div key={o.id}><span>{label} <small>+ {money(o.cents/100)}</small></span>
      <button type="button" aria-label={"− "+label} disabled={!n} onClick={()=>setBowlCounts(a=>adjustBowl(a,o.id,-1,true))}>−</button>
      <output aria-label={label}>{n}</output>
      <button type="button" aria-label={"+ "+label} disabled={Object.values(bowlCounts).reduce((a,b)=>a+b,0)>=4} onClick={()=>setBowlCounts(a=>adjustBowl(a,o.id,1,true))}>+</button></div>;
    })}
  </fieldset>}
  {selectedProduct.options.length > 0 && <div className="modal-options">{selectedProduct.options.map((option) => <small key={option}>{option}</small>)}</div>}
              {ratingEnabled&&<QRExtraDishRating key={ratingScope+":"+selectedProduct.id} menuId={ratingScope} productId={selectedProduct.id} language={language} preview={preview} native={!isIndependent} onVote={recordDishScore}/>}
              {pairings.length > 0 && <div className="pairings">
                  <div className="pairing-grid">
                    {pairings.map((product) => <article key={product.id}>
                        <button className="pairing-photo" style={photoStyle(product)} onClick={() => openProduct(product)}>
                          {product.image ? <ProgressiveMenuPhoto mode="compact" backdrop className={photoClass(product)} src={product.image} alt={product.name} onError={useRecoveredImageFallback} /> : <span>B&C</span>}
                        </button>
                        <div><b>{product.name}</b><small>{shownPrice(product)}</small></div>
                        <button className={`pairing-add ${lastAddedId === product.id ? "added" : ""}`} onClick={() => changeQty(product, 1)} aria-label={`${t.add}: ${product.name}`}>+</button>
                      </article>)}
                  </div>
                </div>}
              {approvedMenuDesign ? <div className="modal-buy review-price-pill">
                <button className="review-price-minus" type="button" aria-label={prefsText.minus} disabled={unavailable.includes(selectedProduct.id)||modalQuantity<=1} onClick={()=>setModalQuantity(q=>Math.max(1,q-1))}>−</button>
                <button type="button" className="modal-add-button" disabled={unavailable.includes(selectedProduct.id) || (cartOnly && (!bc4ModalLine || (bc4ModalLine.addon && !hasPaidBC4Item)))} aria-label={t.addToCart+" × "+modalQuantity+", "+modalPurchasePrice} onClick={addSelectedProductToCart}>
                  <span>{unavailable.includes(selectedProduct.id)?t.unavailable:modalPurchasePrice}</span>
                </button>
                <button className="review-price-plus" type="button" aria-label={prefsText.plus} disabled={unavailable.includes(selectedProduct.id)||(branch==="BC1"&&selectedProduct.id==="4cf13bd6-975c-4123-b944-474944a95af2"&&modalQuantity>=99)} onClick={()=>setModalQuantity(q=>Math.min(q+1,branch==="BC1"&&selectedProduct.id==="4cf13bd6-975c-4123-b944-474944a95af2"?99:Infinity))}>+</button>
              </div> : <div className="modal-buy">
                <div className="modal-stepper" aria-label="Quantity">
                  <button type="button" disabled={unavailable.includes(selectedProduct.id) || modalQuantity <= 1} onClick={() => setModalQuantity((quantity) => Math.max(1, quantity - 1))} aria-label="Decrease quantity">−</button>
                  <b>{modalQuantity}</b>
                  <button type="button" disabled={unavailable.includes(selectedProduct.id) || (branch === "BC1" && selectedProduct.id === "4cf13bd6-975c-4123-b944-474944a95af2" && modalQuantity >= 99)} onClick={() => setModalQuantity((quantity) => Math.min(quantity + 1, branch === "BC1" && selectedProduct.id === "4cf13bd6-975c-4123-b944-474944a95af2" ? 99 : Infinity))} aria-label="Increase quantity">+</button>
                </div>
                <button className="modal-add-button" disabled={unavailable.includes(selectedProduct.id) || (cartOnly && (!bc4ModalLine || (bc4ModalLine.addon && !hasPaidBC4Item)))} onClick={addSelectedProductToCart}>
                  <span>{unavailable.includes(selectedProduct.id) ? t.unavailable : `${t.addToCart}: ${cartOnly ? bc4ModalLine ? money(bc4ModalLine.unitCents * modalQuantity/100) : shownPrice(selectedProduct) : money(selectedProduct.price * modalQuantity)}`}</span>
                </button>
              </div>}
            </div>
          </article>
        </div>}
      {approvedMenuDesign && designPhoto && selectedProduct && <ApprovedPhotoViewer photo={designPhoto} language={language} embedded={preview} onDismiss={()=>setDesignPhoto(null)} />}

      {shownDayOffer && dayOfferPhase !== "hidden" && <button
        type="button"
        className={`qr-day-offer-overlay ${dayOfferPhase === "closing" ? "is-closing" : ""}`}
        onClick={() => setDayOfferPhase("closing")}
        onKeyDown={preview ? (event)=>{if(event.key==="Escape"){event.stopPropagation();setDayOfferPhase("closing");}} : undefined}
        aria-label={language === "ru" ? "Закрыть предложение дня" : language === "az" ? "Günün təklifini bağla" : "Close today's offer"}
      >
        {shownDayOffer.product.image && <ProgressiveMenuPhoto mode="hero" src={shownDayOffer.product.image} alt="" onError={useRecoveredImageFallback} />}
        <span className="qr-day-offer-shade" aria-hidden="true" />
        <span className="qr-day-offer-content">
          <small>{shownDayOffer.eyebrow}</small>
          <strong>{shownDayOffer.product.name}</strong>
          <em>{shownDayOffer.description}</em>
          <span>{language === "ru" ? "Нажмите, чтобы закрыть" : language === "az" ? "Bağlamaq üçün toxunun" : "Tap to close"}</span>
        </span>
      </button>}

      {cartCount > 0 && screen === "menu" && <button className="floating-cart" onClick={() => setScreen("cart")}><span>{cartCount} {t.items}</span><b>{money(cartTotal)} →</b></button>}
      <footer><span>Powered by</span><b>RMS PRO</b><small>{isIndependent?"QR Menu":"QR Menu + Loyalty"}</small></footer>
    </main>;
}
function getLunarPhase(date = new Date()) {
  const synodicMonth = 29.53058867;
  const knownNewMoonUtc = Date.UTC(2000, 0, 6, 18, 14);
  const daysSinceNewMoon = (date.getTime() - knownNewMoonUtc) / 864e5;
  const cyclePosition = ((daysSinceNewMoon % synodicMonth) + synodicMonth) % synodicMonth;
  const phaseIndex = Math.floor((cyclePosition / synodicMonth) * 8 + 0.5) % 8;
  return [
    "new",
    "waxing-crescent",
    "first-quarter",
    "waxing-gibbous",
    "full",
    "waning-gibbous",
    "last-quarter",
    "waning-crescent"
  ][phaseIndex];
}
function WeatherVisual({ kind, phase }) {
  const isNight = phase === "night";
  const showCloud = ["cloudy", "rainy", "cool"].includes(kind);
  const showRain = kind === "rainy";
  const showWind = kind === "windy" || kind === "sunny";
  return <div className={`weather-visual weather-silhouette ${kind} ${isNight ? "night-sky" : "day-sky"}`} aria-hidden="true">
      {!isNight && <i className="weather-sun" />}
      {isNight && <i className="weather-moon" />}
      {showCloud && <><i className="weather-cloud cloud-one" /><i className="weather-cloud cloud-two" /></>}
      {showWind && <><i className="weather-wind wind-one" /><i className="weather-wind wind-two" /></>}
      {showRain && <><i className="weather-rain rain-one" /><i className="weather-rain rain-two" /><i className="weather-rain rain-three" /></>}
    </div>;
}
function OrderLine({ line, controls, onMinus, onPlus }) {
  return <article className="order-line"><div className="mini-photo" style={photoStyle(line)}>{line.image ? <ProgressiveMenuPhoto mode="compact" backdrop className={photoClass(line)} src={line.image} alt="" onError={useRecoveredImageFallback} /> : <span>B&C</span>}</div><div><b>{line.name}</b>{line.bc4Projected && line.option_name && <span>{line.option_name}</span>}<span>{money(line.price)} × {line.qty}</span></div>{controls ? <div className="stepper"><button className="qty-minus" onClick={onMinus} aria-label={`Уменьшить количество ${line.name}`} /><b>{line.qty}</b><button className="qty-plus" onClick={onPlus} aria-label={`Увеличить количество ${line.name}`} /></div> : <strong>{money(line.price * line.qty)}</strong>}</article>;
}
function Empty({ icon, title, text, action, actionLabel = "Перейти в меню" }) {
  return <div className="empty-state"><span>{icon}</span><h3>{title}</h3><p>{text}</p><button className="outline-button" onClick={action}>{actionLabel}</button></div>;
}
function StatusBadge({ status }) {
  const labels = { new: "Заказ получен", requested: "Заказ получен", confirmed: "Подтверждён", preparing: "Готовится", ready: "Заказ готов", payment_requested: "Запрошена оплата", paid: "Оплачен", cancelled: "Отменён" };
  return <span className={`status ${status}`}><i />{labels[status] || status}</span>;
}
