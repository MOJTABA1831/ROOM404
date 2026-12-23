// data/island-map-v2.js — داده‌ی هزارتوی قرون‌وسطایی: ۵ بخش، ۱۶ شیء، شعرهای تصادفی (مختصات در دستگاه دنیای ۱۰۲۹×۱۵۰۶، منطبق با مدل سه‌بعدی)
window.ISLAND_MAP_DATA = {
  "meta": {
    "title": "ROOM 404 — هزارتوی قرون‌وسطایی (۵ بخشی، سه‌بعدی، شعرهای تصادفی)",
    "version": "3.0.0",
    "mesh": "data/labyrinth-mesh.js",
    "worldSize": {
      "width": 1029,
      "height": 1506
    },
    "totalZones": 5,
    "dynamicPoemSets": true,
    "credit": "Medieval Labyrinth by Phil_XG, CC BY 4.0"
  },
  "zones": [
    {
      "id": "zone_1",
      "index": 0,
      "name": "بخش ۱ — تالار ورودی و میدان جنوبی",
      "shortName": "تالار ورودی",
      "themeColor": "#00e5ff",
      "unlockedByDefault": true,
      "bounds": {
        "x": 110,
        "y": 1150,
        "w": 760,
        "h": 300
      },
      "spawnPoint": {
        "x": 248,
        "y": 1290
      },
      "unlockCondition": {
        "type": "poem_and_signal",
        "requiredPoemIds": [
          "poem_1",
          "poem_2"
        ],
        "requiredSignalId": "obj_horn_south_gate",
        "hint": "بیت‌های نیمکت سنگی ورودی و ستون‌های شکسته را بخوان و زنگ دروازه‌ی جنوبی را به صدا درآور تا راه باغ باز شود."
      }
    },
    {
      "id": "zone_2",
      "index": 1,
      "name": "بخش ۲ — باغ حصارکشیده و دالان شرقی",
      "shortName": "باغ و دالان شرقی",
      "themeColor": "#4cd97b",
      "unlockedByDefault": false,
      "bounds": {
        "x": 330,
        "y": 950,
        "w": 560,
        "h": 260
      },
      "spawnPoint": {
        "x": 615,
        "y": 1102
      },
      "unlockCondition": {
        "type": "item_and_poem",
        "requiredItemIds": [
          "item_stone_key"
        ],
        "requiredPoemIds": [
          "poem_3",
          "poem_4"
        ],
        "hint": "کلید سنگی را از میان باغ بردار و بیت‌های ستون‌های دالان شرقی و درگاه باغ را کنار هم بگذار."
      }
    },
    {
      "id": "zone_3",
      "index": 2,
      "name": "بخش ۳ — دالان غربی و چاه تاریک",
      "shortName": "دالان غربی و چاه",
      "themeColor": "#38bdf8",
      "unlockedByDefault": false,
      "bounds": {
        "x": 110,
        "y": 300,
        "w": 420,
        "h": 900
      },
      "spawnPoint": {
        "x": 267,
        "y": 818
      },
      "unlockCondition": {
        "type": "signal_sequence",
        "requiredItemIds": [
          "item_well_scroll"
        ],
        "requiredSignalSequence": [
          "obj_horn_west_corridor",
          "obj_horn_sw_room"
        ],
        "hint": "طومار مهرشده‌ی کنار چاه تاریک را بردار؛ سپس ابتدا زنگ دالان غربی و بعد زنگ حیاط جنوب‌غربی را فعال کن."
      }
    },
    {
      "id": "zone_4",
      "index": 3,
      "name": "بخش ۴ — سکوی مرکزی، پلکان بزرگ و محراب شمال‌غرب",
      "shortName": "سکوی مرکزی",
      "themeColor": "#ffd166",
      "unlockedByDefault": false,
      "bounds": {
        "x": 300,
        "y": 420,
        "w": 480,
        "h": 480
      },
      "spawnPoint": {
        "x": 525,
        "y": 832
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
        "hint": "مهر سرخ را از کنار سکوی مرکزی بردار و سه بیت پراکنده‌ی پلکان بزرگ، محراب شمال‌غربی و قاب سنگی شمال را رمزگشایی کن."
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
        "x": 620,
        "y": 120,
        "w": 360,
        "h": 400
      },
      "spawnPoint": {
        "x": 788,
        "y": 435
      },
      "unlockCondition": {
        "type": "final_core",
        "requiredItemIds": [
          "item_stone_key",
          "item_well_scroll",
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
        "hint": "هر سه یادگار هزارتو و هر هشت بیت را پیدا کن، سپس رمز نهایی ۴۰۴ را در معبد وارد کن."
      }
    }
  ],
  "poemSets": [
    {
      "setId": "set_tide",
      "title": "روایت پژواک سنگ (سناریوی اول)",
      "gateCodes": {
        "zone_1": "1404",
        "zone_2": "2618",
        "zone_3": "3921",
        "zone_4": "4750",
        "zone_5": "4048"
      },
      "poems": {
        "poem_1": {
          "verse": "روی نیمکتِ سنگیِ تالار ورودی، پله‌های کم‌عمقی حک شده که نخستین عددِ راه را می‌شمارند (۱).",
          "garbledVerse": "⚡ [نیمکت سنگی مخدوش شده!] خطوط حک‌شده روی نیمکت خط‌خطی و ناخوانا شده‌اند."
        },
        "poem_2": {
          "verse": "کنارِ ستون‌های شکسته‌ی میدان جنوبی، چهار پاره‌سنگِ افتاده در خاک فرو رفته‌اند (۴) و کلیدِ آغاز ۴۰۴ را کامل می‌کنند.",
          "garbledVerse": "⚡ [ستون‌ها فروریخته‌اند!] عدد حک‌شده روی پایه‌ی ستون پاک شده است."
        },
        "poem_3": {
          "verse": "ستون‌های نشانگرِ دالان شرقی سایه‌شان را بر سنگ‌فرش می‌اندازند؛ دو بار به آن‌ها بنگر (۲۶).",
          "garbledVerse": "⚡ [ستون‌های نشانگر سیاه شده‌اند!] نوشته‌ی پای ستون‌ها با دوده پوشانده شده است."
        },
        "poem_4": {
          "verse": "در درگاهِ باغِ حصارکشیده، هجده آجرِ سرخ در قوسِ ورودی پنهان است (۱۸).",
          "garbledVerse": "⚡ [آجرها جابه‌جا شده‌اند!] شمارش قوس ورودی باغ مخدوش است."
        },
        "poem_5": {
          "verse": "بالای پلکانِ بزرگِ شمالی، چهار پنجره‌ی باریک رو به طلوع باز مانده‌اند (۴).",
          "garbledVerse": "⚡ [پنجره‌ها تخته‌کوب شده‌اند!] متن روی نرده‌ی پلکان ناخواناست."
        },
        "poem_6": {
          "verse": "محرابِ شمال‌غربی کنارِ دالان، هفت حلقه‌ی مسین بر کمر دارد (۷).",
          "garbledVerse": "⚡ [زنگار روی محراب!] حلقه‌ها و نوشته پای محراب مخدوش شده‌اند."
        },
        "poem_7": {
          "verse": "در قابِ سنگیِ شمال، پنجاه شیار هرگز پر نمی‌شوند (۵۰).",
          "garbledVerse": "⚡ [قاب سنگی ترک خورده!] شیارهای حک‌شده‌ی قاب شکسته و ناخواناند."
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
          "verse": "هفت سنگِ سپید در کفِ نیمکتِ ورودی چیده شده‌اند؛ سه ترک از میانشان می‌گذرد (۷۳).",
          "garbledVerse": "⚡ [نیمکت پر از گرد و خاک شده!] سنگ‌های کف نیمکت جابه‌جا و ناخوانا شده‌اند."
        },
        "poem_2": {
          "verse": "بر طاقِ ستون‌های شکسته‌ی جنوب، نوزده کاشیِ سفالی در برابر طوفان دوام آورده‌اند (۱۹).",
          "garbledVerse": "⚡ [ستون‌ها آسیب دیده‌اند!] نوشته‌ی زیر سرستون مخدوش است."
        },
        "poem_3": {
          "verse": "از ستون‌های دالان شرقی تا برجِ مرکزی، پنجاه و دو پله‌ی نامرئی فاصله است (۵۲).",
          "garbledVerse": "⚡ [ستون‌ها خط‌خطی شده‌اند!] شماره‌ی پله‌ها روی سنگ پاک شده است."
        },
        "poem_4": {
          "verse": "چهار طاقِ سنگی در درگاهِ باغ، رو به حیاطِ حصارکشیده گشوده است (۰۴).",
          "garbledVerse": "⚡ [طاق‌ها پوشانده شده‌اند!] کتیبه‌ی بالای درگاه باغ شکسته است."
        },
        "poem_5": {
          "verse": "نه تیرکِ چوبیِ کهن، طاق‌نمای پلکانِ بزرگ را بر دوش می‌کشند (۹).",
          "garbledVerse": "⚡ [دوده روی طاق نشسته!] اعداد حک‌شده روی تیرک‌ها ناخواناست."
        },
        "poem_6": {
          "verse": "محرابِ شمال‌غربی تنها یک دریچه‌ی مخفی رو به شمال دارد (۱).",
          "garbledVerse": "⚡ [پوشش فلزی محراب کنده شده!] علامت روی دریچه پاک شده است."
        },
        "poem_7": {
          "verse": "سی و پنج شیار، قابِ سنگیِ شمال را حلقه زده‌اند (۳۵).",
          "garbledVerse": "⚡ [قاب سنگی واژگون شده!] ارقام حکاکی‌شده محو شده‌اند."
        },
        "poem_8": {
          "verse": "شش مشعلِ خاموش و هفتاد و سه پله‌ی معبد، دروازه‌ی نهاییِ هزارتو را می‌گشایند (۶۰۷۳).",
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
          "verse": "سه حلقه بر نیمکتِ سنگیِ ورودی نقش بسته و هشت ترک از عمق بالا آمده است (۳۸).",
          "garbledVerse": "⚡ [نیمکت سنگی مخدوش شده!] نوشته‌ی لبه‌ی نیمکت تراشیده شده است."
        },
        "poem_2": {
          "verse": "بیست و پنج گره بر طنابِ پرچمِ افتاده کنارِ ستون‌های شکسته بسته شده است (۲۵).",
          "garbledVerse": "⚡ [طناب‌ها بریده شده‌اند!] تابلوی چوبی کنار ستون‌ها شکسته است."
        },
        "poem_3": {
          "verse": "ستون‌های نشانگرِ دالان شرقی، نود و چهار سنگِ سیاه در پایه‌ی خود دارند (۹۴).",
          "garbledVerse": "⚡ [پایه‌ی ستون‌ها مخدوش شده!] اعداد حک‌شده روی سنگ سیاه پاک شده‌اند."
        },
        "poem_4": {
          "verse": "ده ستونِ کوتاه، قوسِ درگاهِ باغ را نگه داشته‌اند (۱۰).",
          "garbledVerse": "⚡ [ستون‌ها خط‌خطی شده‌اند!] شمارش قوس درگاه ناخواناست."
        },
        "poem_5": {
          "verse": "هشت پنجره‌ی رنگی بر دیوارِ شرقیِ پلکانِ بزرگ می‌درخشند (۸).",
          "garbledVerse": "⚡ [شیشه‌ها پوشانده شده‌اند!] متن زیر پنجره‌ها مخدوش شده است."
        },
        "poem_6": {
          "verse": "دو نوارِ نقره‌ای بر بدنه‌ی محرابِ شمال‌غربی نقش بسته است (۲).",
          "garbledVerse": "⚡ [بدنه‌ی محراب خراشیده شده!] نقش روی محراب دیگر دیده نمی‌شود."
        },
        "poem_7": {
          "verse": "نود و سه شیارِ ریز، گردِ قابِ سنگیِ شمال کنده شده‌اند (۹۳).",
          "garbledVerse": "⚡ [قاب سنگی به هم ریخته!] لوح راهنمای قاب شکسته است."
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
          "verse": "شصت و دو شیار از نیمکتِ سنگیِ ورودی تا سنگ‌فرشِ جنوبی ادامه دارد (۶۲).",
          "garbledVerse": "⚡ [کتیبه‌ی نیمکت مخدوش است!] خطوط روی سنگ‌فرش ناخوانا شده‌اند."
        },
        "poem_2": {
          "verse": "چهل و یک فانوسِ خاموش بر ستون‌های شکسته‌ی میدان جنوبی آویزان‌اند (۴۱).",
          "garbledVerse": "⚡ [فانوس‌ها فروریخته‌اند!] یادداشت روی پایه‌ی ستون پاک شده است."
        },
        "poem_3": {
          "verse": "سی و یک شکافِ باریک بر ستون‌های نشانگرِ دالان شرقی دیده می‌شود (۳۱).",
          "garbledVerse": "⚡ [ستون‌ها پوشانده شده‌اند!] نوشته‌ی راهنمای دالان ناخواناست."
        },
        "poem_4": {
          "verse": "هفتاد و پنج آجرِ کهنه در قوسِ درگاهِ باغ خاک می‌خورند (۷۵).",
          "garbledVerse": "⚡ [آجرها به هم ریخته‌اند!] فهرست روی قوس درگاه مخدوش است."
        },
        "poem_5": {
          "verse": "دو دروازه‌ی بزرگ در دو سوی پلکانِ بزرگ روبه‌روی هم ایستاده‌اند (۲).",
          "garbledVerse": "⚡ [سردر پلکان خط‌خطی شده!] نوشته‌ی بالای پلکان پاک شده است."
        },
        "poem_6": {
          "verse": "نه پیچِ برنجی، درپوشِ محرابِ شمال‌غربی را محکم کرده‌اند (۹).",
          "garbledVerse": "⚡ [درپوش محراب زنگ زده!] نشانه‌های روی محراب مخدوش شده‌اند."
        },
        "poem_7": {
          "verse": "شصت و چهار برگِ نقره‌ای دورِ قابِ سنگیِ شمال حک شده‌اند (۶۴).",
          "garbledVerse": "⚡ [قاب سنگی شکسته!] اعداد حک‌شده ناخوانا هستند."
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
      "id": "obj_entry_bench",
      "name": "نیمکت سنگی تالار ورودی",
      "zoneId": "zone_1",
      "x": 172,
      "y": 1336,
      "radius": 50,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_1",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🪑 خطوط حک‌شده‌ی نیمکت سنگی خوانده شد و نخستین بیت آشکار شد."
      }
    },
    {
      "id": "obj_horn_south_gate",
      "name": "فانوس و زنگ دروازه‌ی جنوبی",
      "zoneId": "zone_1",
      "x": 776,
      "y": 1276,
      "radius": 45,
      "mechanics": [
        "horn"
      ],
      "sabotageable": true,
      "hornConfig": {
        "signalId": "obj_horn_south_gate",
        "toneHz": 330,
        "durationMs": 650,
        "cooldownMs": 5000,
        "pulseColor": "#00e5ff",
        "message": "🔔 زنگ دروازه‌ی جنوبی نواخته شد و پژواکش در دالان‌های هزارتو پیچید!"
      }
    },
    {
      "id": "obj_broken_columns",
      "name": "ستون‌های شکسته‌ی میدان جنوبی",
      "zoneId": "zone_1",
      "x": 678,
      "y": 1268,
      "radius": 50,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_2",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🏛️ نوشته‌ی پای ستون‌های شکسته خوانده شد."
      }
    },
    {
      "id": "item_stone_key",
      "name": "کلید سنگی باستانی",
      "zoneId": "zone_2",
      "x": 578,
      "y": 1068,
      "radius": 42,
      "mechanics": [
        "pickup"
      ],
      "sabotageable": false,
      "pickupConfig": {
        "itemId": "item_stone_key",
        "title": "کلید سنگی",
        "icon": "🗝️",
        "description": "کلیدی تراش‌خورده از سنگ که با نمادهای باغ حصارکشیده و دالان شرقی جفت می‌شود."
      }
    },
    {
      "id": "obj_east_posts",
      "name": "ستون‌های نشانگر دالان شرقی",
      "zoneId": "zone_2",
      "x": 826,
      "y": 1024,
      "radius": 50,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_3",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🕯️ نوشته‌ی حکاکی‌شده پای ستون‌های نشانگر آشکار شد."
      }
    },
    {
      "id": "obj_garden_gate",
      "name": "درگاه باغ حصارکشیده",
      "zoneId": "zone_2",
      "x": 615,
      "y": 1143,
      "radius": 52,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_4",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🚪 آجرهای قوس درگاه باغ بررسی شدند."
      }
    },
    {
      "id": "obj_dark_well",
      "name": "چاه تاریک شمال‌غرب",
      "zoneId": "zone_3",
      "x": 270,
      "y": 408,
      "radius": 60,
      "mechanics": [
        "trigger",
        "horn"
      ],
      "sabotageable": false,
      "onTrigger": {
        "showPoem": false,
        "logText": "🕳️ سایه‌ای عظیم در ته چاه تاریک جنبید و پژواکی سرد بالا آمد!"
      },
      "hornConfig": {
        "signalId": "obj_horn_dark_well",
        "toneHz": 196,
        "durationMs": 800,
        "cooldownMs": 6000,
        "pulseColor": "#38bdf8",
        "message": "🌑 صدایی بم از اعماق چاه پاسخ داد و به سمت طومار مهرشده اشاره کرد!"
      }
    },
    {
      "id": "item_well_scroll",
      "name": "طومار مهرشده‌ی کنار چاه",
      "zoneId": "zone_3",
      "x": 495,
      "y": 262,
      "radius": 45,
      "mechanics": [
        "pickup"
      ],
      "sabotageable": false,
      "pickupConfig": {
        "itemId": "item_well_scroll",
        "title": "طومار مهرشده",
        "icon": "📜",
        "description": "طومار مهروموم‌شده‌ای که ترتیب نواختن زنگ‌ها را نشان می‌دهد: اول زنگ دالان غربی، دوم زنگ حیاط جنوب‌غربی."
      }
    },
    {
      "id": "obj_horn_west_corridor",
      "name": "زنگ دالان غربی",
      "zoneId": "zone_3",
      "x": 267,
      "y": 738,
      "radius": 50,
      "mechanics": [
        "horn"
      ],
      "sabotageable": true,
      "hornConfig": {
        "signalId": "obj_horn_west_corridor",
        "toneHz": 440,
        "durationMs": 600,
        "cooldownMs": 4000,
        "pulseColor": "#4cd97b",
        "message": "🔔 زنگ دالان غربی نواخته شد و طنینش در سنگ‌ها پیچید!"
      }
    },
    {
      "id": "obj_horn_sw_room",
      "name": "زنگ حیاط جنوب‌غربی",
      "zoneId": "zone_3",
      "x": 255,
      "y": 1238,
      "radius": 48,
      "mechanics": [
        "horn"
      ],
      "sabotageable": true,
      "hornConfig": {
        "signalId": "obj_horn_sw_room",
        "toneHz": 523,
        "durationMs": 600,
        "cooldownMs": 4000,
        "pulseColor": "#38bdf8",
        "message": "🔔 زنگ حیاط جنوب‌غربی پاسخ زنگ دالان غربی را داد!"
      }
    },
    {
      "id": "obj_grand_stairs",
      "name": "پلکان بزرگ شمالی",
      "zoneId": "zone_4",
      "x": 543,
      "y": 450,
      "radius": 55,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_5",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🪜 کتیبه‌ی بالای پلکان بزرگ خوانده شد."
      }
    },
    {
      "id": "obj_central_dais",
      "name": "سکو و برج مرکزی",
      "zoneId": "zone_4",
      "x": 580,
      "y": 822,
      "radius": 60,
      "mechanics": [
        "trigger"
      ],
      "sabotageable": true,
      "onTrigger": {
        "showPoem": false,
        "logText": "🗼 در پای سکوی مرکزی، درخشش یک مهر موم یاقوتی دیده می‌شود."
      }
    },
    {
      "id": "item_crimson_seal",
      "name": "مهر سرخ سکوی مرکزی",
      "zoneId": "zone_4",
      "x": 682,
      "y": 758,
      "radius": 40,
      "mechanics": [
        "pickup"
      ],
      "sabotageable": false,
      "pickupConfig": {
        "itemId": "item_crimson_seal",
        "title": "مهر سرخ",
        "icon": "🔴",
        "description": "مهر سلطنتی سکوی مرکزی که قفل پله‌های معبد شمال‌شرق را می‌شناسد."
      }
    },
    {
      "id": "obj_altar_nw",
      "name": "محراب شمال‌غربی",
      "zoneId": "zone_4",
      "x": 270,
      "y": 558,
      "radius": 50,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_6",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🕯️ حلقه‌های مسین روی محراب شمرده شدند."
      }
    },
    {
      "id": "obj_stone_frame_north",
      "name": "قاب سنگی شمال",
      "zoneId": "zone_4",
      "x": 688,
      "y": 520,
      "radius": 50,
      "mechanics": [
        "trigger",
        "poem"
      ],
      "poemId": "poem_7",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "🧩 سنگ‌نبشته‌ی میان شیارهای قاب سنگی شمال خوانده شد."
      }
    },
    {
      "id": "obj_grand_temple",
      "name": "معبد گنبدی بزرگ شمال‌شرق (هسته ۴۰۴)",
      "zoneId": "zone_5",
      "x": 788,
      "y": 412,
      "radius": 64,
      "mechanics": [
        "trigger",
        "poem",
        "horn",
        "gate"
      ],
      "poemId": "poem_8",
      "sabotageable": true,
      "onTrigger": {
        "showPoem": true,
        "logText": "⛩️ کتیبه‌ی نهایی معبد گنبدی ROOM 404 پیش روی شماست!"
      },
      "targetZoneIndex": 5,
      "hornConfig": {
        "signalId": "obj_horn_temple_bell",
        "toneHz": 660,
        "durationMs": 900,
        "cooldownMs": 5000,
        "pulseColor": "#ff2d78",
        "message": "🔔 ناقوس معبد گنبدی در سراسر هزارتو طنین انداخت!"
      }
    }
  ]
};
