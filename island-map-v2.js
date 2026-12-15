// data/island-map-v2.js — داده‌های جزیره ۵ بخشی با ۴ سناریوی شعری تصادفی
window.ISLAND_MAP_DATA = {
  "meta": {
    "title": "ROOM 404 — جزیره‌ی ۵ بخشی (نسخه پویا با شعرهای تصادفی)",
    "version": "2.0.0",
    "mapImage": "island-map-clean.jpg",
    "worldSize": {
      "width": 840,
      "height": 1490
    },
    "totalZones": 5,
    "dynamicPoemSets": true
  },
  "zones": [
    {
      "id": "zone_1",
      "index": 0,
      "name": "بخش ۱ — ساحل جنوبی و اسکله‌های چوبی",
      "shortName": "ساحل و اسکله",
      "themeColor": "#00e5ff",
      "unlockedByDefault": true,
      "bounds": {
        "x": 40,
        "y": 1060,
        "w": 760,
        "h": 390
      },
      "spawnPoint": {
        "x": 420,
        "y": 1360
      },
      "unlockCondition": {
        "type": "poem_and_signal",
        "requiredPoemIds": [
          "poem_1",
          "poem_2"
        ],
        "requiredSignalId": "obj_horn_pier_south",
        "hint": "نخستین بیت‌ها را از حوض سنگی و کلبه‌ی سرخ بخوان و بوق اسکله جنوبی را به صدا درآور تا پل قوسی باز شود."
      }
    },
    {
      "id": "zone_2",
      "index": 1,
      "name": "بخش ۲ — دشت شش‌ضلعی و برج دیده‌بانی",
      "shortName": "دشت شش‌ضلعی",
      "themeColor": "#4cd97b",
      "unlockedByDefault": false,
      "bounds": {
        "x": 60,
        "y": 760,
        "w": 720,
        "h": 310
      },
      "spawnPoint": {
        "x": 420,
        "y": 980
      },
      "unlockCondition": {
        "type": "item_and_poem",
        "requiredItemIds": [
          "item_hex_stone"
        ],
        "requiredPoemIds": [
          "poem_3",
          "poem_4"
        ],
        "hint": "سنگ شش‌ضلعی را از میان خانه‌های مرکزی بردار و بیت‌های برج تیره و ساختمان سنگی را کنار هم بگذار."
      }
    },
    {
      "id": "zone_3",
      "index": 2,
      "name": "بخش ۳ — شاخه‌های رودخانه، پل‌ها و آسیاب آبی",
      "shortName": "رودخانه و پل‌ها",
      "themeColor": "#38bdf8",
      "unlockedByDefault": false,
      "bounds": {
        "x": 40,
        "y": 510,
        "w": 760,
        "h": 260
      },
      "spawnPoint": {
        "x": 430,
        "y": 680
      },
      "unlockCondition": {
        "type": "signal_sequence",
        "requiredItemIds": [
          "item_drift_bottle"
        ],
        "requiredSignalSequence": [
          "obj_horn_windmill",
          "obj_horn_west_dock"
        ],
        "hint": "بطری شناور کنار سایه‌ی مرموز آب را بردار؛ سپس ابتدا بوق آسیاب بادی و بعد اسکله غربی را فعال کن."
      }
    },
    {
      "id": "zone_4",
      "index": 3,
      "name": "بخش ۴ — تالار سقف‌آبی، برج سرخ و جنگل شمالی",
      "shortName": "برج سرخ و جنگل",
      "themeColor": "#ffd166",
      "unlockedByDefault": false,
      "bounds": {
        "x": 60,
        "y": 240,
        "w": 720,
        "h": 280
      },
      "spawnPoint": {
        "x": 450,
        "y": 460
      },
      "unlockCondition": {
        "type": "poem_and_item",
        "requiredItemIds": [
          "item_crimson_seal"
        ],
        "requiredPoemIds": [
          "poem_5",
          "poem_6",
          "poem_7"
        ],
        "hint": "مهر سرخ را از پای برج قرمز بردار و سه بیت پراکنده در تالار سقف‌آبی، مخزن طلایی و گلستان شمالی را رمزگشایی کن."
      }
    },
    {
      "id": "zone_5",
      "index": 4,
      "name": "بخش ۵ — معبد گنبدی شمال‌شرق (هسته‌ی نهایی ۴۰۴)",
      "shortName": "معبد ۴۰۴",
      "themeColor": "#ff2d78",
      "unlockedByDefault": false,
      "bounds": {
        "x": 520,
        "y": 30,
        "w": 260,
        "h": 300
      },
      "spawnPoint": {
        "x": 580,
        "y": 210
      },
      "unlockCondition": {
        "type": "final_core",
        "requiredItemIds": [
          "item_hex_stone",
          "item_drift_bottle",
          "item_crimson_seal"
        ],
        "requiredPoemIds": [
          "poem_1",
          "poem_2",
          "poem_3",
          "poem_4",
          "poem_5",
          "poem_6",
          "poem_7",
          "poem_8"
        ],
        "hint": "هر سه یادگار جزیره و هر هشت بیت را پیدا کن، سپس رمز نهایی ۴۰۴ را در معبد وارد کن."
      }
    }
  ],
  "poemSets": [
    {
      "setId": "set_tide",
      "title": "روایت جزر و مد (سناریوی اول)",
      "gateCodes": {
        "zone_1": "1404",
        "zone_2": "2618",
        "zone_3": "3921",
        "zone_4": "4750",
        "zone_5": "4048"
      },
      "poems": {
        "poem_1": {
          "verse": "در حوضِ سنگیِ پایین، یک موجِ بی‌صدا خفته است؛ نخستین عددِ راه، شماره‌ی پله‌های آب است (۱).",
          "garbledVerse": "⚡ [سنگ‌نبشته مخدوش شده!] خطوط حوض سنگی خط‌خطی و ناخوانا شده‌اند."
        },
        "poem_2": {
          "verse": "کنارِ کلبه‌ی سرخِ ساحل، چهار بادبانِ شکسته در شن فرو رفته‌اند (۴) و کلیدِ آغاز ۴۰۴ را کامل می‌کنند.",
          "garbledVerse": "⚡ [پلاک کلبه کنده شده!] عدد حک‌شده روی چوب کلبه پاک شده است."
        },
        "poem_3": {
          "verse": "برجِ تیره در میانه‌ی دشت، سایه‌اش را بر شش ضلع می‌اندازد؛ دو بار به آن بنگر (۲۶).",
          "garbledVerse": "⚡ [دیوار برج سیاه شده!] نوشته‌ی پای برج با دوده پوشانده شده است."
        },
        "poem_4": {
          "verse": "در خانه‌ی سنگیِ جنوب‌غرب، هجده خشتِ خام در دیوارِ شرقی پنهان است (۱۸).",
          "garbledVerse": "⚡ [خشت‌ها جابه‌جا شده‌اند!] شمارش دیوار شرقی مخدوش است."
        },
        "poem_5": {
          "verse": "زیرِ سقفِ آبیِ تالار، چهار پنجره‌ی شمالی رو به طلوع باز مانده‌اند (۴).",
          "garbledVerse": "⚡ [پنجره‌ها تخته کوبیده شده‌اند!] متن روی تیرک سقف ناخواناست."
        },
        "poem_6": {
          "verse": "مخزنِ طلاییِ کنارِ رود، هفت حلقه مسین بر کمر دارد (۷).",
          "garbledVerse": "⚡ [زنگار روی مخزن!] حلقه‌ها و نوشته پای مخزن مخدوش شده‌اند."
        },
        "poem_7": {
          "verse": "در باغِ گل‌های صورتیِ شمال، پنجاه گلبرگ هرگز پژمرده نمی‌شوند (۵۰).",
          "garbledVerse": "⚡ [بوته‌ها لگدمال شده‌اند!] سنگ‌نبشته‌ی باغچه شکسته است."
        },
        "poem_8": {
          "verse": "آن‌که سه یادگار را بر پله‌های معبد بگذارد، عددِ پایانیِ ۴۰۴ را در هشتمین ستون می‌یابد (۴۰۴۸).",
          "garbledVerse": "⚡ [کتیبه‌ی پله‌های معبد مخدوش است!] حروف نهایی کتیبه پاک شده‌اند."
        }
      }
    },
    {
      "setId": "set_wind",
      "title": "روایت بادهای شرقی (سناریوی دوم)",
      "gateCodes": {
        "zone_1": "7319",
        "zone_2": "5204",
        "zone_3": "8642",
        "zone_4": "9135",
        "zone_5": "6073"
      },
      "poems": {
        "poem_1": {
          "verse": "هفت سنگِ سپید در کفِ حوضِ جنوبی چیده شده‌اند؛ سه موج از میانشان می‌گذرد (۷۳).",
          "garbledVerse": "⚡ [آب حوض گل‌آلود شده!] سنگ‌های کف حوض جابه‌جا و ناخوانا شده‌اند."
        },
        "poem_2": {
          "verse": "بر سقفِ کلبه‌ی سرخ، نوزده کاشیِ سفالی در برابر طوفان دوام آورده‌اند (۱۹).",
          "garbledVerse": "⚡ [سقف کلبه آسیب دیده!] نوشته‌ی زیر شیروانی کلبه مخدوش است."
        },
        "poem_3": {
          "verse": "پنجاه و دو پله‌ی مارپیچ، تاریکیِ برجِ میانی را به آسمان وصل می‌کند (۵۲).",
          "garbledVerse": "⚡ [درِ برج قفل و خط‌خطی شده!] شماره‌ی پله‌ها روی سنگ پاک شده است."
        },
        "poem_4": {
          "verse": "چهار طاقِ سنگی در خانه‌ی جنوب‌غرب، رو به دشتِ شش‌ضلعی گشوده است (۰۴).",
          "garbledVerse": "⚡ [طاق‌ها پوشانده شده‌اند!] کتیبه‌ی بالای سردر خانه شکسته است."
        },
        "poem_5": {
          "verse": "نه تیرکِ چوبیِ کهن، سقفِ آبیِ تالار بزرگ را بر دوش می‌کشند (۹).",
          "garbledVerse": "⚡ [دوده روی سقف نشسته!] اعداد حک‌شده روی تیرک‌ها ناخواناست."
        },
        "poem_6": {
          "verse": "مخزنِ طلایی تنها یک دریچه‌ی مخفی رو به شمال‌غرب دارد (۱).",
          "garbledVerse": "⚡ [پوشش فلزی مخزن کنده شده!] علامت روی دریچه پاک شده است."
        },
        "poem_7": {
          "verse": "سی و پنج بوته‌ی وحشی گرداگردِ گل‌های صورتیِ شمال حلقه زده‌اند (۳۵).",
          "garbledVerse": "⚡ [سنگ‌نبشته‌ی باغچه واژگون شده!] ارقام حکاکی‌شده محو شده‌اند."
        },
        "poem_8": {
          "verse": "شش مشعلِ خاموش و هفتاد و سه پله‌ی معبد، دروازه‌ی نهاییِ جزیره را می‌گشایند (۶۰۷۳).",
          "garbledVerse": "⚡ [کتیبه‌ی معبد خط‌خطی شده!] رمز پایانی روی سنگ قابل خواندن نیست."
        }
      }
    },
    {
      "setId": "set_shadow",
      "title": "روایت سایه‌ی اعماق (سناریوی سوم)",
      "gateCodes": {
        "zone_1": "3825",
        "zone_2": "9410",
        "zone_3": "1764",
        "zone_4": "8293",
        "zone_5": "5190"
      },
      "poems": {
        "poem_1": {
          "verse": "سه حلقه در آبِ حوضِ سنگی پدیدار شد و هشت حباب از عمق بالا آمد (۳۸).",
          "garbledVerse": "⚡ [حوض سنگی مخدوش شده!] نوشته‌ی لبه‌ی حوض تراشیده شده است."
        },
        "poem_2": {
          "verse": "بیست و پنج گره بر طنابِ قایقِ کنارِ کلبه‌ی سرخ بسته شده است (۲۵).",
          "garbledVerse": "⚡ [طناب‌ها بریده شده‌اند!] تابلوی چوبی کنار کلبه شکسته است."
        },
        "poem_3": {
          "verse": "برجِ دیده‌بانیِ تیره، نود و چهار سنگِ سیاه در پایه‌ی خود دارد (۹۴).",
          "garbledVerse": "⚡ [پایه‌ی برج مخدوش شده!] اعداد حک‌شده روی سنگ سیاه پاک شده‌اند."
        },
        "poem_4": {
          "verse": "ده ستونِ کوتاه، ایوانِ خانه‌ی سنگیِ جنوب‌غرب را نگه داشته‌اند (۱۰).",
          "garbledVerse": "⚡ [ستون‌ها خط‌خطی شده‌اند!] شمارش ایوان خانه ناخواناست."
        },
        "poem_5": {
          "verse": "هشت پنجره‌ی رنگی بر دیوارِ شرقیِ تالارِ سقف‌آبی می‌درخشند (۸).",
          "garbledVerse": "⚡ [شیشه‌ها پوشانده شده‌اند!] متن زیر پنجره‌ها مخدوش شده است."
        },
        "poem_6": {
          "verse": "دو نوارِ نقره‌ای بر بدنه‌ی مخزنِ طلاییِ کنارِ رود نقش بسته است (۲).",
          "garbledVerse": "⚡ [بدنه‌ی مخزن خراشیده شده!] نقش روی مخزن دیگر دیده نمی‌شود."
        },
        "poem_7": {
          "verse": "نود و سه سنگ‌ریزه در مسیرِ باریکِ گلستانِ شمالی چیده شده‌اند (۹۳).",
          "garbledVerse": "⚡ [مسیر گلستان به هم ریخته!] لوح راهنمای باغچه شکسته است."
        },
        "poem_8": {
          "verse": "پنجاه و یک ستاره بر سقفِ گنبد و نود پله تا محراب، رازِ ۴۰۴ را فاش می‌کند (۵۱۹۰).",
          "garbledVerse": "⚡ [کتیبه‌ی گنبد مخدوش شده!] اعداد پایانی محراب پاک شده‌اند."
        }
      }
    },
    {
      "setId": "set_starlight",
      "title": "روایت فانوس شب (سناریوی چهارم)",
      "gateCodes": {
        "zone_1": "6241",
        "zone_2": "3175",
        "zone_3": "4580",
        "zone_4": "2964",
        "zone_5": "8326"
      },
      "poems": {
        "poem_1": {
          "verse": "شصت و دو قطره از فواره‌ی حوضِ سنگی بر سنگ‌فرش جنوبی چکیده است (۶۲).",
          "garbledVerse": "⚡ [کتیبه‌ی حوض مخدوش است!] خطوط روی سنگ‌فرش ناخوانا شده‌اند."
        },
        "poem_2": {
          "verse": "چهل و یک فانوسِ خاموش در انبارِ کلبه‌ی سرخِ ساحل آویزان‌اند (۴۱).",
          "garbledVerse": "⚡ [درِ انبار کلبه مخدوش شده!] یادداشت روی دیوار کلبه پاک شده است."
        },
        "poem_3": {
          "verse": "سی و یک شکافِ باریک بر دیوارِ بلندِ برجِ تیره دیده می‌شود (۳۱).",
          "garbledVerse": "⚡ [دیوار برج پوشانده شده!] نوشته‌ی راهنمای برج ناخواناست."
        },
        "poem_4": {
          "verse": "هفتاد و پنج کتابِ کهنه در قفسه‌های خانه‌ی سنگیِ جنوب‌غرب خاک می‌خورند (۷۵).",
          "garbledVerse": "⚡ [قفسه‌ها به هم ریخته‌اند!] فهرست روی دیوار خانه مخدوش است."
        },
        "poem_5": {
          "verse": "دو دروازه‌ی بزرگ در دو سوی تالارِ سقف‌آبی روبه‌روی هم ایستاده‌اند (۲).",
          "garbledVerse": "⚡ [سردر تالار خط‌خطی شده!] نوشته‌ی بالای دروازه پاک شده است."
        },
        "poem_6": {
          "verse": "نه پیچِ برنجی، درپوشِ مخزنِ طلاییِ شمال‌غرب را محکم کرده‌اند (۹).",
          "garbledVerse": "⚡ [درپوش مخزن زنگ زده!] نشانه‌های روی مخزن مخدوش شده‌اند."
        },
        "poem_7": {
          "verse": "شصت و چهار برگِ نقره‌ای میانِ بوته‌های گلستانِ شمال پنهان شده‌اند (۶۴).",
          "garbledVerse": "⚡ [سنگ‌نبشته‌ی گلستان شکسته!] اعداد حک‌شده ناخوانا هستند."
        },
        "poem_8": {
          "verse": "هشتاد و سه کلیدِ شکسته و بیست و شش مهر، قفلِ نهاییِ معبد گنبدی را می‌گشایند (۸۳۲۶).",
          "garbledVerse": "⚡ [کتیبه‌ی نهایی معبد مخدوش شده!] ارقام پایانی دروازه پاک شده‌اند."
        }
      }
    }
  ],
  "objects": [
    {
      "id": "obj_stone_basin",
      "name": "حوض سنگی دایره‌ای (جنوب)",
      "zoneId": "zone_1",
      "x": 415,
      "y": 1315,
      "radius": 48,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_1",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "💧 موجی در حوض سنگی پیچید و نخستین بیت شعر آشکار شد."
      }
    },
    {
      "id": "obj_horn_pier_south",
      "name": "فانوس و بوق اسکله جنوبی",
      "zoneId": "zone_1",
      "x": 290,
      "y": 1410,
      "radius": 45,
      "mechanics": [
        "horn"
      ],
      "sabotageable": true,
      "hornConfig": {
        "signalId": "obj_horn_pier_south",
        "toneHz": 330,
        "durationMs": 650,
        "cooldownMs": 5000,
        "pulseColor": "#00e5ff",
        "message": "📯 بوق اسکله جنوبی به صدا درآمد و انعکاس آن روی پل قوسی پیچید!"
      }
    },
    {
      "id": "obj_red_hut_south",
      "name": "کلبه‌ی سرخ ساحلی",
      "zoneId": "zone_1",
      "x": 585,
      "y": 1225,
      "radius": 48,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_2",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🏚️ پلاک چوبی کلبه‌ی سرخ خوانده شد."
      }
    },
    {
      "id": "item_hex_stone",
      "name": "سنگ شش‌ضلعی باستانی",
      "zoneId": "zone_2",
      "x": 435,
      "y": 875,
      "radius": 42,
      "mechanics": [
        "pickup"
      ],
      "sabotageable": false,
      "pickupConfig": {
        "itemId": "item_hex_stone",
        "title": "سنگ شش‌ضلعی",
        "icon": "🪨",
        "description": "سنگی تراش‌خورده با شش وجه که با الگوی زمین مرکزی جزیره جفت می‌شود."
      }
    },
    {
      "id": "obj_dark_tower",
      "name": "برج دیده‌بانی تیره",
      "zoneId": "zone_2",
      "x": 450,
      "y": 955,
      "radius": 50,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_3",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🗼 نوشته‌ی حکاکی‌شده پای برج تیره آشکار شد."
      }
    },
    {
      "id": "obj_stone_building_sw",
      "name": "ساختمان سنگی جنوب‌غرب",
      "zoneId": "zone_2",
      "x": 285,
      "y": 985,
      "radius": 52,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_4",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🧱 خشت‌های شماره‌گذاری‌شده دیوار شرقی بررسی شد."
      }
    },
    {
      "id": "obj_water_shadow_creature",
      "name": "سایه‌ی موجود مرموز در آب غربی",
      "zoneId": "zone_3",
      "x": 75,
      "y": 645,
      "radius": 55,
      "mechanics": [
        "trigger",
        "horn"
      ],
      "sabotageable": false,
      "onTrigger": {
        "showPoem": false,
        "logText": "🌊 سایه‌ای عظیم زیر آبِ غرب جزیره حرکت کرد و موجی به ساحل فرستاد!"
      },
      "hornConfig": {
        "signalId": "obj_horn_water_shadow",
        "toneHz": 196,
        "durationMs": 800,
        "cooldownMs": 6000,
        "pulseColor": "#38bdf8",
        "message": "🐋 صدایی بم از اعماق آب پاسخ داد و به سمت بطری شناور اشاره کرد!"
      }
    },
    {
      "id": "item_drift_bottle",
      "name": "بطری و جعبه‌ی شناور کنار ساحل غرب",
      "zoneId": "zone_3",
      "x": 115,
      "y": 935,
      "radius": 45,
      "mechanics": [
        "pickup"
      ],
      "sabotageable": false,
      "pickupConfig": {
        "itemId": "item_drift_bottle",
        "title": "بطری نقشه‌دار",
        "icon": "🍾",
        "description": "بطری مهروموم‌شده‌ای که ترتیب بوق زدن آسیاب و اسکله را نشان می‌دهد: اول آسیاب، دوم اسکله غرب."
      }
    },
    {
      "id": "obj_horn_windmill",
      "name": "بوق و زنگوله‌ی آسیاب بادی",
      "zoneId": "zone_3",
      "x": 735,
      "y": 910,
      "radius": 50,
      "mechanics": [
        "horn"
      ],
      "sabotageable": true,
      "hornConfig": {
        "signalId": "obj_horn_windmill",
        "toneHz": 440,
        "durationMs": 600,
        "cooldownMs": 4000,
        "pulseColor": "#4cd97b",
        "message": "🌬️ پره‌های آسیاب بادی چرخید و زنگوله‌ی برنزی نواخته شد!"
      }
    },
    {
      "id": "obj_horn_west_dock",
      "name": "بوق اسکله‌ی چوبی غرب",
      "zoneId": "zone_3",
      "x": 135,
      "y": 765,
      "radius": 48,
      "mechanics": [
        "horn"
      ],
      "sabotageable": true,
      "hornConfig": {
        "signalId": "obj_horn_west_dock",
        "toneHz": 523,
        "durationMs": 600,
        "cooldownMs": 4000,
        "pulseColor": "#38bdf8",
        "message": "📯 بوق اسکله‌ی غربی پاسخ زنگوله‌ی آسیاب را داد!"
      }
    },
    {
      "id": "obj_blue_roof_hall",
      "name": "تالار بزرگ با سقف آبی",
      "zoneId": "zone_4",
      "x": 495,
      "y": 620,
      "radius": 52,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_5",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🏛️ کتیبه‌ی زیر سقف آبی تالار مرکزی خوانده شد."
      }
    },
    {
      "id": "obj_red_tower_center",
      "name": "برج سرخ مرکزی",
      "zoneId": "zone_4",
      "x": 465,
      "y": 465,
      "radius": 48,
      "mechanics": [
        "trigger"
      ],
      "sabotageable": true,
      "onTrigger": {
        "showPoem": false,
        "logText": "🗼 در پای برج سرخ، درخشش یک مهر موم یاقوتی دیده می‌شود."
      }
    },
    {
      "id": "item_crimson_seal",
      "name": "مهر سرخ برج مرکزی",
      "zoneId": "zone_4",
      "x": 490,
      "y": 485,
      "radius": 40,
      "mechanics": [
        "pickup"
      ],
      "sabotageable": false,
      "pickupConfig": {
        "itemId": "item_crimson_seal",
        "title": "مهر سرخ",
        "icon": "🔴",
        "description": "مهر سلطنتی برج سرخ که قفل پله‌های معبد شمال‌شرق را می‌شناسد."
      }
    },
    {
      "id": "obj_gold_silo_nw",
      "name": "سازه‌ی استوانه‌ای طلایی (شمال‌غرب)",
      "zoneId": "zone_4",
      "x": 200,
      "y": 445,
      "radius": 48,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_6",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🛢️ حلقه‌های مسین روی مخزن طلایی شمرده شدند."
      }
    },
    {
      "id": "obj_north_garden",
      "name": "گلستان صورتی و سبز شمال",
      "zoneId": "zone_4",
      "x": 510,
      "y": 325,
      "radius": 48,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_7",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🌸 سنگ‌نبشته‌ی میان گل‌های صورتی شمال خوانده شد."
      }
    },
    {
      "id": "obj_grand_temple_ne",
      "name": "معبد گنبدی بزرگ شمال‌شرق (هسته ۴۰۴)",
      "zoneId": "zone_5",
      "x": 625,
      "y": 240,
      "radius": 60,
      "mechanics": [
        "trigger",
        "poem",
        "horn",
        "gate"
      ],
      "poemId": "poem_8",
      "targetZoneIndex": 5,
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "⛩️ کتیبه‌ی نهایی معبد گنبدی ROOM 404 پیش روی شماست!"
      },
      "hornConfig": {
        "signalId": "obj_horn_temple_bell",
        "toneHz": 660,
        "durationMs": 900,
        "cooldownMs": 5000,
        "pulseColor": "#ff2d78",
        "message": "🔔 ناقوس معبد گنبدی در سراسر جزیره طنین انداخت!"
      }
    }
  ]
};
