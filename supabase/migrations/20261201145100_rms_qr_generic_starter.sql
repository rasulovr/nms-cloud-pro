begin;

-- Generic demo data only, never sourced from a working branch or guest profile.
create function public.rms_extra_qr_create_from_starter(p_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v uuid;
begin
  v:=public.rms_extra_qr_name(null,p_name);
  perform public.rms_extra_qr_save(v,0,$starter$
{
  "items": {
    "075d8cf9-264d-5eb6-8c60-6c81097cfea0": {
      "kind": "new",
      "category": "cat:aa8aeebb-7a6c-5d51-8bc1-708bfae7f8a0",
      "price_cents": 650,
      "image": "/menu/starter-oatmeal.jpg",
      "copy": {
        "names": {
          "ru": "Овсянка с фруктами",
          "az": "Meyvəli yulaf sıyığı",
          "en": "Oatmeal with fruit"
        },
        "descriptions": {
          "ru": "Овсяная каша с бананом и ягодами.",
          "az": "Banan və giləmeyvə ilə yulaf sıyığı.",
          "en": "Oatmeal with banana and berries."
        }
      }
    },
    "626f41f6-2945-5408-8736-638367f7ca3b": {
      "kind": "new",
      "category": "cat:aa8aeebb-7a6c-5d51-8bc1-708bfae7f8a0",
      "price_cents": 450,
      "image": "/menu/starter-croissant.jpg",
      "copy": {
        "names": {
          "ru": "Классический круассан",
          "az": "Klassik kruassan",
          "en": "Classic croissant"
        },
        "descriptions": {
          "ru": "Слоёный круассан на сливочном масле.",
          "az": "Kərə yağı ilə qat-qat kruassan.",
          "en": "Flaky butter croissant."
        }
      }
    },
    "8ea4ea0b-1f19-5148-8b71-0c11fdc8e400": {
      "kind": "new",
      "category": "cat:99565f10-856b-5365-8dc2-0805198385ad",
      "price_cents": 1150,
      "image": "/menu/starter-pasta.jpg",
      "copy": {
        "names": {
          "ru": "Паста с томатами",
          "az": "Pomidorlu pasta",
          "en": "Tomato pasta"
        },
        "descriptions": {
          "ru": "Паста с томатным соусом и базиликом.",
          "az": "Pomidor sousu və reyhanla pasta.",
          "en": "Pasta with tomato sauce and basil."
        }
      }
    },
    "a2bacacd-e7a3-51e4-8365-cab1f7d401e5": {
      "kind": "new",
      "category": "cat:99565f10-856b-5365-8dc2-0805198385ad",
      "price_cents": 1490,
      "image": "/menu/starter-chicken.jpg",
      "copy": {
        "names": {
          "ru": "Курица с овощами",
          "az": "Tərəvəzli toyuq",
          "en": "Chicken with vegetables"
        },
        "descriptions": {
          "ru": "Курица на гриле со свежими овощами.",
          "az": "Təzə tərəvəzlərlə qril toyuq.",
          "en": "Grilled chicken with fresh vegetables."
        }
      }
    },
    "e7e8a05c-ef63-5e3d-8b9d-a04c5b5dd268": {
      "kind": "new",
      "category": "cat:391acc00-1276-554c-8450-0ad0759ef654",
      "price_cents": 790,
      "image": "/menu/starter-cheesecake.jpg",
      "copy": {
        "names": {
          "ru": "Ягодный чизкейк",
          "az": "Giləmeyvəli çizkeyk",
          "en": "Berry cheesecake"
        },
        "descriptions": {
          "ru": "Сливочный чизкейк с ягодами.",
          "az": "Giləmeyvə ilə qaymaqlı çizkeyk.",
          "en": "Creamy cheesecake with berries."
        }
      }
    },
    "700ae54c-da5c-5a4d-8d66-c5c69459ddce": {
      "kind": "new",
      "category": "cat:391acc00-1276-554c-8450-0ad0759ef654",
      "price_cents": 350,
      "image": "/menu/starter-cookies.jpg",
      "copy": {
        "names": {
          "ru": "Печенье с шоколадом",
          "az": "Şokoladlı peçenye",
          "en": "Chocolate chip cookies"
        },
        "descriptions": {
          "ru": "Печенье с кусочками шоколада.",
          "az": "Şokolad parçaları ilə peçenye.",
          "en": "Cookies with chocolate chips."
        }
      }
    },
    "dead7de2-f9b9-5180-8f45-ce8d6e9e77db": {
      "kind": "new",
      "category": "cat:6421555a-14d1-55c0-8f4a-ada96a0a82d8",
      "price_cents": 550,
      "image": "/menu/starter-cappuccino.jpg",
      "copy": {
        "names": {
          "ru": "Капучино",
          "az": "Kapuçino",
          "en": "Cappuccino"
        },
        "descriptions": {
          "ru": "Эспрессо со вспененным молоком.",
          "az": "Süd köpüyü ilə espresso.",
          "en": "Espresso with steamed milk and foam."
        }
      }
    },
    "9cbc36a2-b76e-55b4-8257-b6767db20136": {
      "kind": "new",
      "category": "cat:6421555a-14d1-55c0-8f4a-ada96a0a82d8",
      "price_cents": 650,
      "image": "/menu/starter-lemonade.jpg",
      "copy": {
        "names": {
          "ru": "Лимонад с мятой",
          "az": "Nanəli limonad",
          "en": "Mint lemonade"
        },
        "descriptions": {
          "ru": "Лимон, мята и лёд.",
          "az": "Limon, nanə və buz.",
          "en": "Lemon, mint and ice."
        }
      }
    }
  },
  "categories": {
    "cat:aa8aeebb-7a6c-5d51-8bc1-708bfae7f8a0": {
      "names": {
        "ru": "Завтраки",
        "az": "Səhər yeməkləri",
        "en": "Breakfast"
      }
    },
    "cat:99565f10-856b-5365-8dc2-0805198385ad": {
      "names": {
        "ru": "Горячие блюда",
        "az": "İsti yeməklər",
        "en": "Main dishes"
      }
    },
    "cat:391acc00-1276-554c-8450-0ad0759ef654": {
      "names": {
        "ru": "Десерты",
        "az": "Desertlər",
        "en": "Desserts"
      }
    },
    "cat:6421555a-14d1-55c0-8f4a-ada96a0a82d8": {
      "names": {
        "ru": "Напитки",
        "az": "İçkilər",
        "en": "Drinks"
      }
    }
  },
  "order": {
    "cat:aa8aeebb-7a6c-5d51-8bc1-708bfae7f8a0": [
      "075d8cf9-264d-5eb6-8c60-6c81097cfea0",
      "626f41f6-2945-5408-8736-638367f7ca3b"
    ],
    "cat:99565f10-856b-5365-8dc2-0805198385ad": [
      "8ea4ea0b-1f19-5148-8b71-0c11fdc8e400",
      "a2bacacd-e7a3-51e4-8365-cab1f7d401e5"
    ],
    "cat:391acc00-1276-554c-8450-0ad0759ef654": [
      "e7e8a05c-ef63-5e3d-8b9d-a04c5b5dd268",
      "700ae54c-da5c-5a4d-8d66-c5c69459ddce"
    ],
    "cat:6421555a-14d1-55c0-8f4a-ada96a0a82d8": [
      "dead7de2-f9b9-5180-8f45-ce8d6e9e77db",
      "9cbc36a2-b76e-55b4-8257-b6767db20136"
    ]
  },
  "offer": null
}
$starter$::jsonb,false);
  return v;
end
$$;
revoke all on function public.rms_extra_qr_create_from_starter(text) from public,anon,authenticated;
grant execute on function public.rms_extra_qr_create_from_starter(text) to authenticated;

-- Permanent deletion is a separate action and cannot target an active menu.
create function public.rms_extra_qr_delete_archived(p_branch uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare v uuid;
begin
  if public.rms_security_is_protected_admin() is not true then raise exception 'QR_MENU_FORBIDDEN' using errcode='42501'; end if;
  delete from rms_qr_extra.menus where id=p_branch and purge_at is not null returning id into v;
  if v is null then raise exception 'QR_MENU_NOT_ARCHIVED'; end if;
  return v;
end
$$;
revoke all on function public.rms_extra_qr_delete_archived(uuid) from public,anon,authenticated;
grant execute on function public.rms_extra_qr_delete_archived(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
