// app.js — вынесено из index.html (T-74, 24.08.2026)
// Блок COMPANIES ниже перегенерируется скриптом update_site.py при каждом
// обновлении каталога из Google Таблицы — см. update_site.py.

function submitForm() {
  const name = document.getElementById("f-name").value.trim();
  const phone = document.getElementById("f-phone").value.trim();
  if (!name || !phone) {
    alert("Заполните название компании и телефон/Telegram");
    return;
  }
  if (!document.getElementById("f-consent").checked) {
    alert("Нужно согласиться с политикой конфиденциальности и обработкой персональных данных");
    return;
  }
  const directions = document.getElementById("f-directions").value.trim();
  const site = document.getElementById("f-site").value.trim();
  const desc = document.getElementById("f-desc").value.trim();
  const msg = encodeURIComponent(
    "Заявка на добавление в каталог MyAvtoAgregator.ru\n\n" +
    "Компания: " + name + "\n" +
    "Контакт: " + phone + "\n" +
    (directions ? "Направления: " + directions + "\n" : "") +
    (site ? "Сайт/канал: " + site + "\n" : "") +
    (desc ? "О компании: " + desc : "")
  );
  // T-190 (22.11.2026): раньше ссылка вела на КАНАЛ @My_Avto_Agregator — у канала нет
  // поля сообщения, ?text= там не работает, заявка не отправлялась (жалоба HORGOS AUTO).
  // Теперь — личный чат @LesnikovM, где текст подставляется и его можно отправить.
  window.open("https://t.me/LesnikovM?text=" + msg, "_blank");
  document.getElementById("form-success").style.display = "block";
  ["f-name","f-phone","f-directions","f-site","f-desc"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("f-consent").checked = false;
}

// --- Массовая заявка по всем компаниям (задача #49) ---
// CloudPayments ещё не подключён (реквизиты/публичный ID появятся позже) —
// это ЗАГЛУШКА: cloudPaymentsCheckout() ничего не списывает по-настоящему,
// просто помечает заявку как "к оплате" и продолжает поток. Когда
// CloudPayments будет готов, здесь нужно заменить тело функции на
// настоящий вызов виджета, например:
//
//   const widget = new cp.CloudPayments();
//   widget.charge({ publicId: 'pk_...', amount: amountRub, currency: 'RUB',
//     description: 'Услуга подбора — рассылка запроса по компаниям',
//     accountId: phone, email: email }, onSuccess, onFail);
//
// email передаётся в кассу для отправки электронного чека (54-ФЗ) —
// CloudPayments поддерживает встроенную интеграцию с онлайн-кассой,
// свой отдельный чек генерировать не нужно, если чек включён в
// настройках кассы у провайдера. и вызывать onNext() только из
// onSuccess (сейчас onNext() вызывается сразу, без реальной оплаты).
function cloudPaymentsCheckout(amountRub, phone, email, onNext) {
  console.log("[CloudPayments STUB] онлайн-оплата ещё не подключена, пропускаю шаг оплаты", { amountRub, phone, email });
  onNext();
}

// Бэкенд задачи #49/#51 (telegram_bot_service.py) — вариант "личка бота,
// без общих групп" (10.08.2026, решение пользователя: клиент в общей
// группе видел бы чужие заявки, это неприемлемо). Пока бэкенд не
// задеплоен на VPS (нужен токен бота от @BotFather + systemd/nginx —
// см. PROJECT_STATE.md), MASS_REQUEST_API будет недоступен, поэтому ниже
// есть fallback на старое поведение (диплинк с готовым текстом в общий
// аккаунт), чтобы форма не ломалась до деплоя.
const MASS_REQUEST_API = "https://myavto-agregator.ru/api/mass-request";
const BOT_USERNAME = "MyAvtoAgregator_bot"; // реальный бот создан 12.08.2026, ждём деплоя backend'а на VPS (см. deploy/DEPLOY_BOT.md)

function submitMassRequest(event) {
  event.preventDefault();
  const name = document.getElementById("mr-name").value.trim();
  const phone = document.getElementById("mr-phone").value.trim();
  const email = document.getElementById("mr-email").value.trim();
  const direction = document.getElementById("mr-direction").value;
  const budget = document.getElementById("mr-budget").value.trim();
  const model = document.getElementById("mr-model").value.trim();
  const website = document.getElementById("mr-website").value; // T-21: honeypot, у людей всегда пусто
  if (!name || !phone || !direction) {
    alert("Заполните имя, телефон/Telegram и направление");
    return false;
  }
  if (!email || !email.includes("@")) {
    alert("Укажите email для связи");
    return false;
  }
  // Открываем вкладку СИНХРОННО, сразу по клику — это единственный момент,
  // когда браузер считает window.open() "инициированным пользователем" и не
  // блокирует его как всплывающее окно. Если открыть окно ПОСЛЕ ответа
  // fetch() (как было раньше), к этому моменту контекст клика уже утерян и
  // Safari/Chrome тихо блокируют окно — снаружи выглядит как "нажал
  // отправить, ничего не произошло", хотя заявка на сервере создаётся
  // успешно (баг найден 12.08.2026 через живой тест с пользователем).
  // Адрес подставляем в него позже, когда узнаем request_id/fallback-текст.
  const tgWindow = window.open("", "_blank");
  // T-20 (18.08.2026, по решению пользователя): пока не подключена
  // настоящая касса, услуга бесплатна — 0 вместо 990, чтобы сумма здесь
  // совпадала с тем, что видно в интерфейсе (см. .mr-price-old/.mr-price-free
  // выше). Когда CloudPayments будет готов — вернуть 990 здесь И убрать
  // зачёркивание цены в разметке одновременно, не порознь.
  cloudPaymentsCheckout(0, phone, email, () => {
    fetch(MASS_REQUEST_API, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({name, phone, email, direction, budget, model, website})
    })
      .then(r => { if (!r.ok) throw new Error("backend error"); return r.json(); })
      .then(data => {
        const url = "https://t.me/" + (data.bot_username || BOT_USERNAME) + "?start=req_" + data.request_id;
        if (tgWindow) tgWindow.location.href = url; else window.open(url, "_blank");
      })
      .catch(() => {
        // Бэкенд ещё не задеплоен/недоступен — старое поведение как fallback,
        // чтобы клиент всё равно мог отправить заявку.
        const msg = encodeURIComponent(
          "Заявка на рассылку по всем компаниям (бесплатно, MyAvtoAgregator.ru)\n\n" +
          "Имя: " + name + "\n" +
          "Контакт: " + phone + "\n" +
          "Email: " + email + "\n" +
          "Направление: " + direction + "\n" +
          (budget ? "Бюджет: " + budget + "\n" : "") +
          (model ? "Что ищет: " + model : "")
        );
        const url = "https://t.me/LesnikovM?text=" + msg; // T-190: не канал, см. submitForm()
        if (tgWindow) tgWindow.location.href = url; else window.open(url, "_blank");
      })
      .finally(() => {
        document.getElementById("mr-success").style.display = "block";
        ["mr-name","mr-phone","mr-email","mr-budget","mr-model","mr-website"].forEach(id => document.getElementById(id).value = "");
        document.getElementById("mr-direction").value = "";
        document.getElementById("mr-consent").checked = false;
      });
  });
  return false;
}

// 17.08.2026: нативные отзывы на сайте — модалка openReviewModal() вместо
// кнопки, которая раньше вела на сторонние площадки (см. CSS-комментарий у
// .review-modal-overlay и /api/review в telegram_bot_service.py). Каждый
// отзыв уходит на модерацию (moderate_reviews.py на сервере) и появляется
// в reviewsList компании только после того, как владелец его одобрит и
// прогонит update_site.py.
const REVIEW_API = "https://myavto-agregator.ru/api/review";

// T-60 (18.08.2026, по запросу пользователя): счётчик посетителей.
// Один POST на загрузку страницы — инкрементит и сразу возвращает
// актуальное число, подставляем в плейсхолдер #visitCount из .stats-bar
// (см. update_site.py — сама плашка генерируется там, число сюда
// приходит с бэкенда, не из Google Sheets). Если бэкенд недоступен —
// тихо оставляем "…", без alert'ов и сломанной страницы.
fetch("https://myavto-agregator.ru/api/visit", {method: "POST"})
  .then(r => { if (!r.ok) throw new Error("backend error"); return r.json(); })
  .then(data => {
    const el = document.getElementById("visitCount");
    if (el && typeof data.count === "number") el.textContent = data.count.toLocaleString("ru-RU");
  })
  .catch(() => {});
let rvSelectedRating = 0;
let rvCurrentCompany = null;

function reviewWordRu(n) {
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return "отзыв";
  if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return "отзыва";
  return "отзывов";
}

function updateReviewStars() {
  document.querySelectorAll("#rvStars span").forEach(s => {
    s.classList.toggle("on", parseInt(s.dataset.star, 10) <= rvSelectedRating);
  });
}
document.getElementById("rvStars")?.addEventListener("click", (e) => {
  const star = e.target.closest("span[data-star]");
  if (!star) return;
  rvSelectedRating = parseInt(star.dataset.star, 10);
  updateReviewStars();
});

function openReviewModal(companyId) {
  const c = COMPANIES.find(x => x.id === companyId);
  if (!c) return;
  rvCurrentCompany = c;
  document.getElementById("reviewModalCompany").textContent = c.name;
  const items = c.reviewsList || [];
  document.getElementById("reviewModalList").innerHTML = items.map(r => {
    const stars = parseInt(r.rating, 10) || 0;
    return `<div class="review-item">
      <div class="review-item-head">
        <span class="review-item-author">${r.author}</span>
        <span class="review-item-stars">${"★".repeat(stars)}${"☆".repeat(5 - stars)}</span>
      </div>
      <div class="review-item-text">${r.text}</div>
      ${r.date ? `<div class="review-item-date">${r.date.split(" ")[0]}</div>` : ""}
    </div>`;
  }).join("");
  rvSelectedRating = 0;
  updateReviewStars();
  document.getElementById("rv-author").value = "";
  document.getElementById("rv-text").value = "";
  document.getElementById("rv-contact").value = "";
  document.getElementById("rv-website").value = "";
  document.getElementById("reviewModalForm").style.display = "";
  document.getElementById("reviewModalSuccess").classList.remove("open");
  document.getElementById("reviewModalOverlay").classList.add("open");
}

function closeReviewModal() {
  document.getElementById("reviewModalOverlay").classList.remove("open");
}

function submitReview(event) {
  event.preventDefault();
  if (!rvCurrentCompany) return false;
  const author = document.getElementById("rv-author").value.trim();
  const text = document.getElementById("rv-text").value.trim();
  const contact = document.getElementById("rv-contact").value.trim();
  const website = document.getElementById("rv-website").value; // T-21: honeypot
  if (!author || !text) {
    alert("Заполните имя и текст отзыва");
    return false;
  }
  if (!rvSelectedRating) {
    alert("Поставьте оценку от 1 до 5 звёзд");
    return false;
  }
  if (text.length < 10) {
    alert("Текст отзыва слишком короткий — расскажите чуть подробнее о своём опыте");
    return false;
  }
  fetch(REVIEW_API, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({
      company_id: rvCurrentCompany.id,
      company_name: rvCurrentCompany.name,
      author_name: author,
      rating: rvSelectedRating,
      text, contact, website
    })
  })
    .then(r => { if (!r.ok) throw new Error("backend error"); return r.json(); })
    .then(() => {
      document.getElementById("reviewModalForm").style.display = "none";
      document.getElementById("reviewModalSuccess").classList.add("open");
    })
    .catch(() => {
      alert("Не удалось отправить отзыв — попробуйте ещё раз чуть позже.");
    });
  return false;
}

// filterDir переопределяется ниже (после того как определены COMPANIES/
// applyFilters/renderCompanies) — там же настоящая реализация с фильтрацией.
// doSearch просто прокручивает к каталогу и вызывает тот же applyFilters,
// что и живой поиск при вводе (было: alert-заглушка "в реальной версии
// здесь будет фильтрация" — баг, из-за которого поиск по кнопке/Enter не
// работал, хотя ввод текста уже фильтровал список; 10.08.2026).
function doSearch() {
  applyFilters();
  document.getElementById('catalog')?.scrollIntoView({behavior: 'smooth'});
}

document.getElementById('mainSearch').addEventListener('keydown', e => {
  if (e.key === 'Enter') doSearch();
});

// Калькулятор растаможки — 01.09.2026 (T-61, часть "растаможка").
// Раньше это была функция calcPrice() с 4 захардкоженными строками-заглушками
// на страну — не расчёт, а таблица выдуманных чисел. Заменено на реальную
// формулу для физлица, ввозящего авто для личного пользования (не юрлицо,
// не коммерческий ввоз для перепродажи — это другая, более дорогая схема).
//
// Источники (проверены напрямую по первоисточникам 01.09.2026):
// - Пошлина: Решение Совета ЕЭК от 20.12.2017 №107 «Об отдельных вопросах,
//   связанных с товарами для личного пользования», Приложение №2, Таблица 2,
//   п.3 (легковые авто, ТН ВЭД 8703), с учётом изменений по 18.10.2024 №87.
//   https://eec.eaeunion.org/upload/medialibrary/48d/754bnati3u804penijmb0h866e5g6cng/Prilozhenie-2_107.pdf
// - Утильсбор: Постановление Правительства РФ от 26.12.2013 №1291, с изм.
//   от Постановления №1713 от 01.11.2025 (вступило в силу 01.12.2025) —
//   именно это изменение добавило порог по мощности (л.с.), не только по
//   объёму двигателя. http://government.ru/docs/all/161708/
// - Курс EUR/RUB: ЦБ РФ на 01.09.2026 — 100,5714 ₽. Захардкожен ниже,
//   НЕ обновляется автоматически — при использовании через несколько
//   месяцев курс нужно обновить вручную (EUR_RATE ниже).
//
// Важные ограничения (честно, не скрываем):
// - Ставки пошлины и коэффициент утильсбора верны только для физлица,
//   личное пользование, не для перепродажи. Юрлица/коммерческий ввоз
//   считаются иначе (в т.ч. отдельно НДС) — здесь не реализовано.
// - 01.09.2026 (уточнение T-116): изначально утильсбор считался только
//   в границах льготного порога (ДВС ≤3000см³ и ≤160 л.с.; электро/гибрид
//   ≤80 л.с.), а выше порога показывалось "считается индивидуально". Это
//   было неверно по духу (пользователь сразу столкнулся с этим на обычной
//   машине 1999см³/204 л.с.) — оказалось, что раздел I пп.3-4 Перечня
//   к ПП №1291 содержит ПОЛНУЮ прогрессивную таблицу коэффициентов именно
//   для физлиц/личного пользования (а не только льготную ставку), с явными
//   годовыми колонками 2024-2030. Прочитана целиком напрямую с
//   customs.gov.ru (см. UTIL_ICE_PERSONAL/UTIL_EV_PERSONAL ниже) — теперь
//   считаем полностью, а не только льготную часть.
// - Доставка — ориентировочная оценка (те же старые числа по стране, что
//   были в заглушке), не тариф конкретного перевозчика и не связана с
//   реальными объявлениями на площадках (Encar/Mobile.de/китайские
//   агрегаторы) — это отдельная, не реализованная часть задачи T-61
//   (нужен бэкенд-прокси из-за CORS + вопрос легальности парсинга по ToS
//   площадок), пользователь пока вводит цену авто сам.

// T-117 (01.09.2026): курсы ЦБ РФ для конвертации стоимости авто ($/¥/₩/₽)
// в EUR (формула пошлины — в EUR по тексту Решения №107, см. выше) и для
// отображения. Это СИД-значения на момент написания — update_site.py при
// каждом обычном прогоне подставляет сюда актуальные курсы напрямую с
// cbr.ru (см. fetch_cbr_rates.py). ВАЖНО (уже наступали на эти грабли,
// T-117-fix): не пиши в этом комментарии буквально код объявления
// следующей строки в кавычках — update_site.py ищет его наивным find()
// по всему файлу, и находит ПЕРВОЕ совпадение, даже если оно внутри
// комментария, а не настоящий код. Из-за этого объявление CBR_RATES ниже
// один раз склеилось с этим комментарием, и весь калькулятор упал
// (EUR_RATE = CBR_RATES.EUR бросал ReferenceError, TDZ на EUR_RATE).
// update_site.py теперь ищет с переводом строки перед "const", но
// всё равно не переписывай следующую строку буквально нигде выше неё.
const CBR_RATES = {"_date": "30.12.2026", "USD": 82.081, "EUR": 87.6379, "CNY": 12.2955, "KRW": 0.061406};

const EUR_RATE = CBR_RATES.EUR; // курс EUR нужен формуле пошлины отдельно от остальных валют

// Доставка — цифры от пользователя на 01.09.2026, каждая в той валюте, в
// которой реально выставляют счёт на этом направлении (не всегда рубли).
// В рубли переводится в момент расчёта через CBR_RATES, а не один раз
// захардкожено — так сумма не протухнет, когда курс обновится отдельно.
// ОАЭ убрано (не актуально), добавлены Грузия и Киргизия (01.09.2026).
const DELIVERY_FROM = {
  korea: { amount: 1500, currency: "USD" }, // до Владивостока
  china: { amount: 150000, currency: "RUB" },
  japan: { amount: 200000, currency: "RUB" },
  usa: { amount: 350000, currency: "RUB" },
  europe: { amount: 5500, currency: "EUR" },
  georgia: { amount: 90000, currency: "RUB" },
  kyrgyzstan: { amount: 1500, currency: "USD" },
};

// Пакет услуг брокера — не растаможка сама по себе (та считается отдельно
// выше), а сопутствующие обязательные процедуры: хранение на СВХ (склад
// временного хранения), оценочная экспертиза (нужна, когда таможенная
// стоимость не подтверждена инвойсом), СБКТС (свидетельство о безопасности
// конструкции — обязательно для машин без ОТТС), ЭПТС (электронный паспорт
// ТС, без него не поставить на учёт) и оформление/подача расчёта
// утилизационного сбора в таможню. Фиксированная ориентировочная сумма от
// пользователя — не выведена из формулы, честно помечена как ориентир.
const BROKER_SERVICES_RUB = 110000;
const BROKER_SERVICES_LABEL = "Услуги брокера (СВХ, оценочная экспертиза, СБКТС, ЭПТС, оформление утильсбора)";

// Комиссия экспортёра — % от стоимости авто, который берёт сторона,
// организующая покупку/вывоз на площадке продавца. От пользователя указана
// только для направления "Европа" (де-факто Германия — основной рынок
// экспортёров на этом направлении), 01.09.2026. Для остальных стран не
// задана — не выдумываем ставку, комиссия там просто не учитывается (не то
// же самое, что "не удалось посчитать": для других стран этот пункт
// действительно не понадобился пользователю).
const EXPORTER_COMMISSION_RATE = 0.06; // 6%, только для country === 'europe'

// T-151 (03.09.2026, по запросу пользователя, ставка уточнена отдельным
// вопросом: "3%") — комиссия платёжного агента за проведение оплаты
// продавцу, применяется НЕЗАВИСИМО от страны (в отличие от комиссии
// экспортёра выше, только для Европы). Цифра от пользователя, НЕ сверена
// мной по официальному/рыночному источнику — честно помечено в строке
// расшифровки, см. invoiceCommissionLine() ниже. Единственное
// override-поле в калькуляторе с выбором режима "процент/сумма в валюте"
// — см. calc${prefix}OverrideMode в toggleOverrideRateRow().
const INVOICE_COMMISSION_RATE = 0.03; // 3%, цифра от пользователя, не сверена

// Комиссия импортёра — фиксированная ориентировочная сумма (не % от
// стоимости, в отличие от комиссии экспортёра выше), от пользователя,
// применяется независимо от страны — это плата за организацию сделки на
// стороне ввоза, не привязана к конкретному рынку продавца.
const IMPORTER_COMMISSION_RUB = 150000;

// T-123 (02.09.2026, по запросу пользователя — "таможенное оформление тоже
// добавить нужно, в зависимости от стоимости данный платёж меняется").
// Таможенный сбор за таможенные операции — Постановление Правительства РФ
// №1638 от 23.10.2025, действует с 01.01.2026 (ставки выросли на 11,7-15,3%
// по сравнению с 2025, верхний порог партии — с 7 до 10 млн₽). Сверено
// по двум независимым источникам (petercargo.ru, ost-term.ru — оба цитируют
// одинаковые 8 диапазонов, дата публикации 2026), это отдельный от пошлины
// и НДС платёж, применяется одинаково к любому ввозу (физлицо/юрлицо,
// легковой/грузовой) — привязан только к заявленной таможенной стоимости.
// ВАЖНО: сам текст Постановления №1638 напрямую не открывали (нет доступа
// к publication.pravo.gov.ru из песочницы), это вторичный источник — по
// возможности сверить с оригиналом при следующей ежемесячной проверке.
const CUSTOMS_FEE_BANDS = [
  { max: 200000, fee: 1231 },
  { max: 450000, fee: 2462 },
  { max: 1200000, fee: 4924 },
  { max: 2700000, fee: 13541 },
  { max: 4200000, fee: 18465 },
  { max: 5500000, fee: 21344 },
  { max: 10000000, fee: 49240 },
  { max: null, fee: 73860 },
];

function customsFeeRub(priceRub) {
  if (!priceRub) return null; // без заявленной стоимости сбор не определить
  return findBand(CUSTOMS_FEE_BANDS, priceRub, 'max').fee;
}

// T-124 (02.09.2026, по запросу пользователя — "пикап" после уточнения про
// категорию N1). Пикапы и лёгкие грузовики попадают под ТН ВЭД 8704, а не
// 8703 — критерии из Решения Комиссии ТС №751 от 18.11.2011 (число осей,
// полная масса, отношение длины платформы к базе, расчётная масса груза
// vs пассажиров — не "визуально грузовой"/"визуально легковой"). Раздел
// I калькулятора (M1) сюда НЕ применим.
//
// Утильсбор — раздел II той же страницы customs.gov.ru ("Транспортные
// средства... категорий N1, N2 и N3"), коэффициенты только по массе, БЕЗ
// деления по мощности/объёму (в отличие от M1) — сверено напрямую по живой
// странице, item 5/6/7 (до 2,5т / 2,5-3,5т / 3,5-5т — тяжелее не
// поддерживаем, не нужно для пикапов). ВАЖНО: у этой таблицы, в отличие от
// M1, коэффициенты заполнены уже с 2024 года (не "-" как у M1) — значит и
// логика "минимальный год 2025" здесь не годится, берём с 2024.
//
// В отличие от M1 у грузовых НЕТ отдельной "льготной" ставки для физлиц —
// в разделе II нет подраздела "ввозимые физическими лицами для личного
// пользования" вообще (проверено — все вхождения "личного пользования" на
// странице лежат либо в разделе I у M1, либо дальше у других категорий,
// не внутри диапазона раздела II). Поэтому для N1 расчёт одинаковый для
// физ- и юрлица — importerType здесь не используется.
const UTIL_TRUCK = [
  { maxMass: 2500, byYear: { "2024": [5.07, 7.36], "2025": [5.57, 8.1], "2026": [6.13, 8.91], "2027": [6.74, 9.8], "2028": [7.42, 10.78], "2029": [8.16, 11.85], "2030": [8.97, 13.04] } },
  { maxMass: 3500, byYear: { "2024": [5.46, 7.94], "2025": [6, 8.73], "2026": [6.6, 9.61], "2027": [7.26, 10.57], "2028": [7.99, 11.62], "2029": [8.79, 12.79], "2030": [9.67, 14.06] } },
  { maxMass: 5000, byYear: { "2024": [5.71, 8.5], "2025": [6.28, 9.35], "2026": [6.91, 10.29], "2027": [7.6, 11.31], "2028": [8.36, 12.44], "2029": [9.2, 13.69], "2030": [10.12, 15.06] } },
];

// T-127 (02.09.2026, по запросу пользователя после сверки его файла
// "Новые ставки с 1 января" — он совпал 1-в-1, 196 строк, со столбцом
// "2026" уже зашитых таблиц). forceYear — необязательный параметр для
// предпросмотра 2027 года (см. calcCustoms, чекбокс calcPreview2027):
// БЕЗ него функция сама берёт текущий год, как и раньше — предпросмотр
// ничего не меняет в обычном расчёте, только когда явно попросили.
function utilFeeTruckRub(age, maxMass, forceYear) {
  const year = forceYear || String(Math.max(2024, Math.min(2030, new Date().getFullYear())));
  const ageKey = age === 'lt3' ? 0 : 1;
  const band = findBand(UTIL_TRUCK, maxMass, 'maxMass');
  const pair = band.byYear[year];
  return pair ? 20000 * pair[ageKey] : null;
}

// Пошлина для N1 — ОДИН источник (ost-term.ru, брокер, не сверено по
// второй независимой площадке в отличие от таблицы таможенного сбора
// выше) — 15% бензин / 10% дизель, флэт, без деления по возрасту/массе/
// объёму двигателя. Честно ниже эпистемический статус этой цифры, чем у
// остального в файле — стоит перепроверить по ЕТТ ЕАЭС напрямую при
// возможности. НДС 22% — как обычно, от (стоимость + пошлина). Акциза
// НЕТ — грузовые категории N1 не облагаются акцизом (подтверждено тем же
// источником: "не применяется ставка акциза").
const DUTY_TRUCK_RATE = { petrol: 0.15, diesel: 0.10 };

function dutyTruckRub(fuelType, priceRub) {
  const duty = priceRub * DUTY_TRUCK_RATE[fuelType];
  const vat = (priceRub + duty) * 0.22;
  return { duty, vat, total: duty + vat };
}

// currency !== "RUB" здесь означает "нужно конвертировать по курсу ЦБ РФ" —
// используется для доставки и прочих сумм НЕ являющихся стоимостью самого
// авто (для неё — отдельная priceCurrencyToRub() ниже, с надбавкой).
function toRub(amount, currency) {
  return currency === "RUB" ? amount : amount * CBR_RATES[currency];
}

// T-126 (02.09.2026, по запросу пользователя: "курс евро бери =1 еденица
// к курсу цб, к курсу $ +3 единицы для расчета стоимости самого авто в
// стране вывоза"). По курсу ЦБ РФ реально купить/перевести валюту нельзя
// (см. оговорку в методологии) — пользователь задал вручную конкретную
// надбавку поверх официального курса ЦБ РФ, но ТОЛЬКО для перевода
// стоимости самой машины (не для доставки/прочих сумм — toRub() выше
// используется без изменений для них). Не выведена из какого-то
// официального источника — это личная оценка пользователя, не "средний
// курс обменников" и не что-то ещё сверяемое. CNY/KRW пользователь не
// упоминал — считаем без надбавки (по чистому курсу ЦБ), а не выдумываем
// цифру.
const PRICE_RATE_MARKUP_RUB = { EUR: 1, USD: 3, CNY: 0, KRW: 0 };

// T-135 (02.09.2026, по запросу пользователя: "прибавлять стоимость авто,
// добавить окно ввода своего курса") — рядом с полем "Стоимость авто"
// появилось поле "свой курс" (только для €/$, показывается/прячется
// togglePriceRateRow() ниже). Если оно заполнено, это ПОЛНЫЙ курс за
// единицу валюты, введённый пользователем, — используется вместо курса
// ЦБ РФ + фиксированной надбавки из T-126 (не складывается с ней, а
// заменяет весь расчёт целиком: пользователь один раз явно называет
// число, а не два разных источника). Поле пустое — поведение то же, что
// было: курс ЦБ РФ + надбавка из PRICE_RATE_MARKUP_RUB. Для ¥/₩ своего
// курса как и раньше нет — не выдумываем то, что не просили.
function priceRateFor(currency) {
  if (currency === 'RUB') return 1;
  if (currency === 'EUR' || currency === 'USD') {
    // T-152: "свой курс" учитывается, только если тумблер "Свой курс"
    // реально включён — та же логика, что overrideAmountRub() для
    // остальных override-полей (не читать значение из скрытого поля вслепую).
    const useOwnRateEl = document.getElementById('calcValueUseOwnRate');
    const useOwnRate = useOwnRateEl ? useOwnRateEl.checked : true;
    if (useOwnRate) {
      const manualRateEl = document.getElementById('calcValueRate');
      const manualRate = manualRateEl ? parseFloat(manualRateEl.value) : NaN;
      if (!isNaN(manualRate)) return manualRate;
    }
  }
  return CBR_RATES[currency] + (PRICE_RATE_MARKUP_RUB[currency] || 0);
}

function priceCurrencyToRub(amount, currency) {
  return currency === 'RUB' ? amount : amount * priceRateFor(currency);
}

// T-135 — показывает/прячет строку "свой курс" под полем "Стоимость авто"
// в зависимости от выбранной валюты (только €/$, как и у override-полей
// в T-134).
// T-152 (03.09.2026, по запросу пользователя: "стоимость авто, через
// тумблер сделать свой курс") — тумблер "Свой курс" сам по себе виден
// только для €/$ (calcValueRateToggleWrap), поле ввода курса — только
// когда тумблер ещё и включён (calcValueRateRow), по умолчанию выключен.
function togglePriceRateRow() {
  const currency = document.getElementById('calcCurrency').value;
  const isEurUsd = (currency === 'EUR' || currency === 'USD');
  const toggleWrap = document.getElementById('calcValueRateToggleWrap');
  if (toggleWrap) toggleWrap.style.display = isEurUsd ? '' : 'none';
  const useOwnRateEl = document.getElementById('calcValueUseOwnRate');
  const useOwnRate = useOwnRateEl ? useOwnRateEl.checked : false;
  const row = document.getElementById('calcValueRateRow');
  row.style.display = (isEurUsd && useOwnRate) ? '' : 'none';
}

// Строка "Стоимость авто: ..." для расшифровки расчёта — общая для веток
// M1 и N1. T-129 (02.09.2026): подробное объяснение курса+надбавки убрано
// отсюда в методологию/источники под калькулятором — здесь остаётся
// только сумма и дата курса, не занимает три строки при каждом расчёте.
// T-135 (02.09.2026): раньше здесь была фраза "см. методологию" без
// самого курса — по принципу "честность важнее оптимизма" использованный
// курс должен быть виден прямо в расшифровке расчёта, а не только в
// свёрнутом тексте методологии. Теперь строка явно называет курс и его
// источник: "свой курс" (T-135, если задан), "курс ЦБ РФ + надбавка"
// (T-126, по умолчанию для €/$) или просто "курс ЦБ РФ" (¥/₩, надбавки
// нет).
function priceLine(priceRub, priceInput, currency) {
  if (!priceInput) return null;
  if (currency === 'RUB') return `Стоимость авто: ${fmtRub(priceRub)}`;
  const rate = priceRateFor(currency);
  let rateSource;
  if (currency === 'EUR' || currency === 'USD') {
    const useOwnRateEl = document.getElementById('calcValueUseOwnRate');
    const useOwnRate = useOwnRateEl ? useOwnRateEl.checked : true;
    const manualRateEl = document.getElementById('calcValueRate');
    const manualRate = useOwnRate && manualRateEl ? parseFloat(manualRateEl.value) : NaN;
    rateSource = !isNaN(manualRate) ? 'свой курс' : `курс ЦБ РФ на ${CBR_RATES._date} + надбавка ${PRICE_RATE_MARKUP_RUB[currency]}₽`;
  } else {
    rateSource = `курс ЦБ РФ на ${CBR_RATES._date}`;
  }
  return `Стоимость авто: ${fmtRub(priceRub)} (по курсу ${rate} ₽, ${rateSource})`;
}

// T-134 (02.09.2026, по запросу пользователя: "в окошках своя сумма
// добавить выбор валюты, при выборе валюты евро и доллара добавить
// окошка ручного ввода курса") — показывает/прячет строку "свой курс"
// под полем "своя сумма" в зависимости от выбранной валюты. Вызывается
// из onchange у каждого из 4 селектов валюты в index.html.
//
// T-141 (02.09.2026, по запросу пользователя, со скриншотом: "когда
// фишка выключена убирай совсем из вида окна для ручного ввода") —
// добавлена вторая обязанность: прятать ВЕСЬ блок "своя сумма" (поле +
// выбор валюты), не только строку "свой курс", когда соответствующий
// чекбокс "Учитывать X" выключен — раньше поле оставалось на виду,
// хотя ни на что не влияло (выключенный пункт полностью убирается из
// расчёта, см. T-131). Теперь вызывается также из onchange самого
// чекбокса (см. index.html), не только из onchange выбора валюты.
// Id чекбокса выводится из prefix (`calcInclude${prefix}`) — совпадает
// у всех 4 полей с "Учитывать"-чекбоксом (Delivery/ExporterCommission/
// ImporterCommission/Broker). Поле "Таможенная стоимость" (T-136,
// prefix='CustomsValue') такого чекбокса не имеет вообще — тогда
// getElementById вернёт null, и included остаётся true (как и раньше,
// это поле не гейтится ничем), никакого спецкейса не понадобилось.
//
// T-149 (03.09.2026, по запросу пользователя: "окно своя сумма, свой
// курс по умолчанию выключено через тумблер дополнительный") — добавлен
// ВТОРОЙ уровень гейта: `calc${prefix}UseOverride` — отдельный тумблер
// "Своя сумма" (по умолчанию ВЫКЛЮЧЕН), решает, показывать ли само поле
// ввода + валюту, независимо от основного "Учитывать X" (который решает,
// участвует ли пункт в расчёте вообще). У CustomsValue/EaeuCustoms
// (T-136/T-142/T-147) отдельного тумблера "Своя сумма" нет — там ЕДИНЫЙ
// тумблер уже совмещает обе роли (включить пункт = показать поле), тогда
// useOverrideCheckbox будет null и useOverride падает обратно на
// included — поведение этих двух полей не меняется вообще.
// T-151 (03.09.2026, по запросу пользователя: "тут нужно на выбор либо
// процент либо в валюте ручной ввод" — для нового поля "Комиссия оплаты
// инвойса") — добавлен ТРЕТИЙ, необязательный уровень: если у префикса
// есть свой селектор режима (`calc${prefix}OverrideMode`, значения
// 'percent'/'amount'), переключает видимость процентного/суммового
// под-блоков (`calc${prefix}PercentWrap`/`calc${prefix}AmountWrap`) и
// учитывает режим при показе строки "свой курс" — курс нужен только в
// режиме "сумма" (в режиме "процент" нет валюты вообще, показывать курс
// бессмысленно). У остальных полей своего селектора режима нет —
// modeEl будет null, isAmountMode остаётся true, поведение не меняется.
function toggleOverrideRateRow(prefix) {
  const includeCheckbox = document.getElementById(`calcInclude${prefix}`);
  const included = includeCheckbox ? includeCheckbox.checked : true;
  const subToggleWrap = document.getElementById(`calc${prefix}SubToggleWrap`);
  if (subToggleWrap) subToggleWrap.style.display = included ? '' : 'none';
  const useOverrideCheckbox = document.getElementById(`calc${prefix}UseOverride`);
  const useOverride = useOverrideCheckbox ? useOverrideCheckbox.checked : included;
  const wrap = document.getElementById(`calc${prefix}OverrideWrap`);
  if (wrap) wrap.style.display = (included && useOverride) ? '' : 'none';

  const modeEl = document.getElementById(`calc${prefix}OverrideMode`);
  let isAmountMode = true;
  if (modeEl) {
    isAmountMode = modeEl.value === 'amount';
    const percentWrap = document.getElementById(`calc${prefix}PercentWrap`);
    const amountWrap = document.getElementById(`calc${prefix}AmountWrap`);
    if (percentWrap) percentWrap.style.display = isAmountMode ? 'none' : '';
    if (amountWrap) amountWrap.style.display = isAmountMode ? '' : 'none';
  }

  const currency = document.getElementById(`calc${prefix}OverrideCurrency`)?.value;
  const row = document.getElementById(`calc${prefix}OverrideRateRow`);
  if (row) row.style.display = (included && useOverride && isAmountMode && (currency === 'EUR' || currency === 'USD')) ? '' : 'none';
}

// Читает поле "своя сумма" + выбранную валюту + (для €/$) необязательный
// свой курс, возвращает сумму в рублях. NaN, если поле "своя сумма"
// пустое — это сигнал "override не задан, берём нашу оценку", ровно тот
// же смысл, что раньше был у голого parseFloat(...).value в T-131. Свой
// курс — пусто, значит берём курс ЦБ РФ, как обычно (для ¥/₩ свой курс
// вообще не предлагаем — этого никто не просил, см. комментарий в
// index.html).
// T-150 (03.09.2026, по скриншоту пользователя: "свой курс для таможни
// обведенный убрать совсем") — поле "свой курс" у "Таможенной стоимости"
// (calc${prefix}OverrideRate для prefix='CustomsValue') убрано из HTML
// целиком. Ниже — defensive null-check на getElementById(...OverrideRate),
// а не жёсткая привязка к prefix==='CustomsValue' — так безопаснее для
// остальных 6 override-полей, если у кого-то из них тоже когда-нибудь
// уберут это поле, ничего не сломается молча.
// T-152 (03.09.2026, обнаружено попутно при добавлении тумблера "свой
// курс" для стоимости авто — реальный баг, не гипотетический) —
// раньше эта функция читала поле "своя сумма" НАПРЯМУЮ, не проверяя
// тумблер "Своя сумма" (calc${prefix}UseOverride, T-149): если
// пользователь один раз вводил число, потом выключал тумблер (поле
// визуально прячется), оставшееся в СКРЫТОМ поле число всё равно молча
// участвовало в расчёте — тумблер выглядел выключенным, но ни на что не
// влиял. Добавлена проверка в самом начале: если у префикса есть
// тумблер "Своя сумма" и он выключен — сразу NaN, независимо от того,
// что реально записано в скрытом поле. У CustomsValue/EaeuCustoms
// (T-136/T-142/T-147) отдельного тумблера "Своя сумма" нет — там
// единственный главный тумблер и так проверяется отдельно на месте
// вызова (см. `includeCustomsValue ? overrideAmountRub(...) : NaN` в
// calcCustoms()), здесь для них ничего не меняется.
function overrideAmountRub(prefix) {
  const useOverrideCheckbox = document.getElementById(`calc${prefix}UseOverride`);
  if (useOverrideCheckbox && !useOverrideCheckbox.checked) return NaN;
  const amount = parseFloat(document.getElementById(`calc${prefix}Override`).value);
  if (isNaN(amount)) return NaN;
  const currency = document.getElementById(`calc${prefix}OverrideCurrency`).value;
  if (currency === 'RUB') return amount;
  if (currency === 'EUR' || currency === 'USD') {
    const rateEl = document.getElementById(`calc${prefix}OverrideRate`);
    const rateInput = rateEl ? parseFloat(rateEl.value) : NaN;
    const rate = !isNaN(rateInput) ? rateInput : CBR_RATES[currency];
    return amount * rate;
  }
  return amount * CBR_RATES[currency];
}

// Уточняющая приписка к строке расшифровки, когда "своя сумма" введена
// не в рублях — какая валюта/сумма/курс были использованы, и чей это
// курс (свой или ЦБ РФ). Пустая строка для RUB — там уточнять нечего.
// T-152: та же проверка тумблера "Своя сумма", что и в overrideAmountRub
// выше — иначе приписка "(своя сумма ... по курсу ...)" могла бы
// появиться в расшифровке даже когда своя сумма фактически выключена.
function overrideCurrencyNote(prefix) {
  const useOverrideCheckbox = document.getElementById(`calc${prefix}UseOverride`);
  if (useOverrideCheckbox && !useOverrideCheckbox.checked) return '';
  const currency = document.getElementById(`calc${prefix}OverrideCurrency`).value;
  if (currency === 'RUB') return '';
  const amount = parseFloat(document.getElementById(`calc${prefix}Override`).value);
  if (isNaN(amount)) return '';
  const SYMBOL = { USD: '$', EUR: '€', CNY: '¥', KRW: '₩' };
  let rate = CBR_RATES[currency];
  let rateSource = `курс ЦБ РФ на ${CBR_RATES._date}`;
  if (currency === 'EUR' || currency === 'USD') {
    const rateEl = document.getElementById(`calc${prefix}OverrideRate`);
    const rateInput = rateEl ? parseFloat(rateEl.value) : NaN;
    if (!isNaN(rateInput)) {
      rate = rateInput;
      rateSource = 'свой курс';
    }
  }
  return ` (${SYMBOL[currency]}${amount.toLocaleString('ru-RU')} по курсу ${rate} ₽, ${rateSource})`;
}

// T-131 (02.09.2026, по запросу пользователя: "нужно добавить самому
// ставить значения: доставка, комиссия импортера, экспортера, услуги
// брокера") — четыре одинаковых по смыслу хелпера: строка расшифровки
// меняется в зависимости от того, взята сумма из нашей оценки или введена
// пользователем вручную (override). Общие для веток M1 и N1, чтобы не
// дублировать текст в четырёх местах. T-134: добавлен параметр
// overrideNote — приписка про валюту/курс из overrideCurrencyNote() выше,
// пустая строка, если override в рублях или не задан вовсе.
function deliveryLine(delivery, deliveryOverride, deliveryOrig, overrideNote) {
  return !isNaN(deliveryOverride)
    ? `Доставка: ${fmtRub(delivery)}${overrideNote} — указано вручную`
    : `Доставка: от ${fmtRub(delivery)}${deliveryOrig} — ориентировочно`;
}

function exporterCommissionLine(exporterCommission, exporterCommissionOverride, overrideNote) {
  return !isNaN(exporterCommissionOverride)
    ? `Комиссия экспортёра: ${fmtRub(exporterCommission)}${overrideNote} — указано вручную`
    : `Комиссия экспортёра (Германия, ${EXPORTER_COMMISSION_RATE * 100}% от стоимости авто): ${fmtRub(exporterCommission)}`;
}

function importerCommissionLine(importerCommission, importerCommissionOverride, overrideNote) {
  return !isNaN(importerCommissionOverride)
    ? `Комиссия импортёра: ${fmtRub(importerCommission)}${overrideNote} — указано вручную`
    : `Комиссия импортёра: от ${fmtRub(importerCommission)} — ориентировочно`;
}

// T-151: единственная из пяти *Line()-функций, у которой ДВА возможных
// "указано вручную" варианта (процент или сумма в валюте), плюс третий,
// дефолтный (наша оценка 3%) — см. calc${prefix}OverrideMode.
function invoiceCommissionLine(invoiceCommission, mode, customPercent, invoiceCommissionOverride, overrideNote) {
  if (mode === 'percent' && !isNaN(customPercent)) {
    return `Комиссия оплаты инвойса (свой процент ${customPercent}% от стоимости авто): ${fmtRub(invoiceCommission)} — указано вручную`;
  }
  if (mode === 'amount' && !isNaN(invoiceCommissionOverride)) {
    return `Комиссия оплаты инвойса: ${fmtRub(invoiceCommission)}${overrideNote} — указано вручную`;
  }
  return `Комиссия оплаты инвойса (${INVOICE_COMMISSION_RATE * 100}% от стоимости авто — цифра от пользователя, не сверена по источнику): ${fmtRub(invoiceCommission)}`;
}

function brokerLine(broker, brokerOverride, overrideNote) {
  return !isNaN(brokerOverride)
    ? `${BROKER_SERVICES_LABEL}: ${fmtRub(broker)}${overrideNote} — указано вручную`
    : `${BROKER_SERVICES_LABEL}: от ${fmtRub(broker)} — ориентировочно`;
}

// Полная таблица коэффициентов утильсбора для физлица (личное пользование),
// ДВС — источник: customs.gov.ru, "Коэффициенты утилизационного сбора на
// колесные ТС", раздел I, п.4 ("...ввозимые физическими лицами для личного
// пользования"), актуальная редакция на 01.09.2026 (изменена 02.12.2025).
// https://customs.gov.ru/uchastnikam-ved/uplata-tamozhennyx-i-inyx-platezhej/rekvizity-dlya-uplaty-utilizaczionn/utilizaczionnyj-sbor-na-kolesnye-transportnye-sredstva/koefficzienty-utilizaczionnogo-sbora-na-kolesnye-transportnye-sredstva-(shassi)-i-priczepy-k-nim
// Структура: [{maxCm3 (null=безлимит), bands:[{maxKw (null=безлимит), byYear:{год:[новое,>3лет]}}]}]
// "-" в оригинальной таблице (2024 год — правило ещё не действовало) записано как null.
const UTIL_ICE_PERSONAL = [{"maxCm3": 1000, "bands": [{"maxKw": 51.48, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 73.55, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 95.61, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 117.68, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 139.75, "byYear": {"2024": [null, null], "2025": [12.8, 23.7], "2026": [15.36, 28.44], "2027": [16.9, 31.28], "2028": [18.59, 34.41], "2029": [20.44, 37.85], "2030": [22.49, 41.64]}}, {"maxKw": 161.81, "byYear": {"2024": [null, null], "2025": [13.2, 24.4], "2026": [15.84, 29.28], "2027": [17.42, 32.21], "2028": [19.17, 35.43], "2029": [21.08, 38.97], "2030": [23.19, 42.87]}}, {"maxKw": 183.88, "byYear": {"2024": [null, null], "2025": [13.5, 25.1], "2026": [16.2, 30.12], "2027": [17.82, 33.13], "2028": [19.6, 36.45], "2029": [21.56, 40.09], "2030": [23.72, 44.1]}}, {"maxKw": 205.94, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23.0, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 228.0, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23.0, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 250.07, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23.0, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 272.13, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23.0, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 294.2, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23.0, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 316.26, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23.0, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 338.33, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23.0, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 367.75, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23.0, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": null, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23.0, 40.09], "2030": [25.3, 44.1]}}]}, {"maxCm3": 2000, "bands": [{"maxKw": 51.48, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 73.55, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 95.61, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 117.68, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 139.75, "byYear": {"2024": [null, null], "2025": [37.5, 62.2], "2026": [45.0, 74.64], "2027": [49.5, 82.1], "2028": [54.45, 90.31], "2029": [59.9, 99.35], "2030": [65.88, 109.28]}}, {"maxKw": 161.81, "byYear": {"2024": [null, null], "2025": [39.7, 66.0], "2026": [47.64, 79.2], "2027": [52.4, 87.12], "2028": [57.64, 95.83], "2029": [63.41, 105.42], "2030": [69.75, 115.96]}}, {"maxKw": 183.88, "byYear": {"2024": [null, null], "2025": [42.1, 69.9], "2026": [50.52, 83.88], "2027": [55.57, 92.27], "2028": [61.13, 101.49], "2029": [67.24, 111.64], "2030": [73.97, 122.81]}}, {"maxKw": 205.94, "byYear": {"2024": [null, null], "2025": [47.6, 76.6], "2026": [57.12, 91.92], "2027": [62.83, 101.11], "2028": [69.12, 111.22], "2029": [76.03, 122.35], "2030": [83.63, 134.58]}}, {"maxKw": 228.0, "byYear": {"2024": [null, null], "2025": [53.8, 83.8], "2026": [64.56, 100.56], "2027": [71.02, 110.62], "2028": [78.12, 121.68], "2029": [85.93, 133.85], "2030": [94.52, 147.23]}}, {"maxKw": 250.07, "byYear": {"2024": [null, null], "2025": [60.8, 91.8], "2026": [72.96, 110.16], "2027": [80.26, 121.18], "2028": [88.28, 133.29], "2029": [97.11, 146.62], "2030": [106.82, 161.29]}}, {"maxKw": 272.13, "byYear": {"2024": [null, null], "2025": [69.3, 100.5], "2026": [83.16, 120.6], "2027": [91.48, 132.66], "2028": [100.62, 145.93], "2029": [110.69, 160.52], "2030": [121.75, 176.57]}}, {"maxKw": 294.2, "byYear": {"2024": [null, null], "2025": [79.0, 110.0], "2026": [94.8, 132.0], "2027": [104.28, 145.2], "2028": [114.71, 159.72], "2029": [126.18, 175.69], "2030": [138.8, 193.26]}}, {"maxKw": 316.26, "byYear": {"2024": [null, null], "2025": [90.0, 120.5], "2026": [108.0, 144.6], "2027": [118.8, 159.06], "2028": [130.68, 174.97], "2029": [143.75, 192.46], "2030": [158.12, 211.71]}}, {"maxKw": 338.33, "byYear": {"2024": [null, null], "2025": [102.7, 132.0], "2026": [123.24, 158.4], "2027": [135.56, 174.24], "2028": [149.12, 191.66], "2029": [164.03, 210.83], "2030": [180.44, 231.91]}}, {"maxKw": 367.75, "byYear": {"2024": [null, null], "2025": [117.0, 144.5], "2026": [140.4, 173.4], "2027": [154.44, 190.74], "2028": [169.88, 209.81], "2029": [186.87, 230.8], "2030": [205.56, 253.87]}}, {"maxKw": null, "byYear": {"2024": [null, null], "2025": [133.4, 158.2], "2026": [160.08, 189.84], "2027": [176.09, 208.82], "2028": [193.7, 229.71], "2029": [213.07, 252.68], "2030": [234.37, 277.94]}}]}, {"maxCm3": 3000, "bands": [{"maxKw": 51.48, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 73.55, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 95.61, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 117.68, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 139.75, "byYear": {"2024": [null, null], "2025": [96.11, 144.0], "2026": [115.34, 172.8], "2027": [126.87, 190.08], "2028": [139.56, 209.09], "2029": [153.51, 230.0], "2030": [168.87, 253.0]}}, {"maxKw": 161.81, "byYear": {"2024": [null, null], "2025": [98.5, 145.9], "2026": [118.2, 175.08], "2027": [130.02, 192.59], "2028": [143.02, 211.85], "2029": [157.32, 233.03], "2030": [173.06, 256.33]}}, {"maxKw": 183.88, "byYear": {"2024": [null, null], "2025": [100.1, 148.0], "2026": [120.12, 177.6], "2027": [132.13, 195.36], "2028": [145.35, 214.9], "2029": [159.88, 236.39], "2030": [175.87, 260.02]}}, {"maxKw": 205.94, "byYear": {"2024": [null, null], "2025": [105.0, 152.5], "2026": [126.0, 183.0], "2027": [138.6, 201.3], "2028": [152.46, 221.43], "2029": [167.71, 243.57], "2030": [184.48, 267.93]}}, {"maxKw": 228.0, "byYear": {"2024": [null, null], "2025": [109.2, 157.1], "2026": [131.04, 188.52], "2027": [144.14, 207.37], "2028": [158.56, 228.11], "2029": [174.41, 250.92], "2030": [191.86, 276.01]}}, {"maxKw": 250.07, "byYear": {"2024": [null, null], "2025": [113.6, 161.4], "2026": [136.32, 193.68], "2027": [149.95, 213.05], "2028": [164.95, 234.35], "2029": [181.44, 257.79], "2030": [199.59, 283.57]}}, {"maxKw": 272.13, "byYear": {"2024": [null, null], "2025": [118.1, 165.9], "2026": [141.72, 199.08], "2027": [155.89, 218.99], "2028": [171.48, 240.89], "2029": [188.63, 264.98], "2030": [207.49, 291.47]}}, {"maxKw": 294.2, "byYear": {"2024": [null, null], "2025": [122.9, 170.6], "2026": [147.48, 204.72], "2027": [162.23, 225.19], "2028": [178.45, 247.71], "2029": [196.3, 272.48], "2030": [215.93, 299.73]}}, {"maxKw": 316.26, "byYear": {"2024": [null, null], "2025": [127.8, 175.4], "2026": [153.36, 210.48], "2027": [168.7, 231.53], "2028": [185.57, 254.68], "2029": [204.12, 280.15], "2030": [224.53, 308.16]}}, {"maxKw": 338.33, "byYear": {"2024": [null, null], "2025": [132.9, 180.3], "2026": [159.48, 216.36], "2027": [175.43, 238.0], "2028": [192.97, 261.8], "2029": [212.27, 287.98], "2030": [233.49, 316.77]}}, {"maxKw": 367.75, "byYear": {"2024": [null, null], "2025": [138.2, 185.3], "2026": [165.84, 222.36], "2027": [182.42, 244.6], "2028": [200.67, 269.06], "2029": [220.73, 295.96], "2030": [242.81, 325.56]}}, {"maxKw": null, "byYear": {"2024": [null, null], "2025": [143.7, 190.5], "2026": [172.44, 228.6], "2027": [189.68, 251.46], "2028": [208.65, 276.61], "2029": [229.52, 304.27], "2030": [252.47, 334.69]}}]}, {"maxCm3": 3500, "bands": [{"maxKw": 51.48, "byYear": {"2024": [null, null], "2025": [107.67, 164.84], "2026": [129.2, 197.81], "2027": [142.12, 217.59], "2028": [156.34, 239.35], "2029": [171.97, 263.28], "2030": [189.17, 289.61]}}, {"maxKw": 73.55, "byYear": {"2024": [null, null], "2025": [107.67, 164.84], "2026": [129.2, 197.81], "2027": [142.12, 217.59], "2028": [156.34, 239.35], "2029": [171.97, 263.28], "2030": [189.17, 289.61]}}, {"maxKw": 95.61, "byYear": {"2024": [null, null], "2025": [107.67, 164.84], "2026": [129.2, 197.81], "2027": [142.12, 217.59], "2028": [156.34, 239.35], "2029": [171.97, 263.28], "2030": [189.17, 289.61]}}, {"maxKw": 117.68, "byYear": {"2024": [null, null], "2025": [107.67, 164.84], "2026": [129.2, 197.81], "2027": [142.12, 217.59], "2028": [156.34, 239.35], "2029": [171.97, 263.28], "2030": [189.17, 289.61]}}, {"maxKw": 139.75, "byYear": {"2024": [null, null], "2025": [109.8, 166.7], "2026": [131.76, 200.04], "2027": [144.94, 220.04], "2028": [159.43, 242.05], "2029": [175.37, 266.25], "2030": [192.91, 292.88]}}, {"maxKw": 161.81, "byYear": {"2024": [null, null], "2025": [112.0, 168.5], "2026": [134.4, 202.2], "2027": [147.84, 222.42], "2028": [162.62, 244.66], "2029": [178.89, 269.13], "2030": [196.78, 296.04]}}, {"maxKw": 183.88, "byYear": {"2024": [null, null], "2025": [114.3, 170.3], "2026": [137.16, 204.36], "2027": [150.88, 224.8], "2028": [165.96, 247.28], "2029": [182.56, 272.0], "2030": [200.82, 299.2]}}, {"maxKw": 205.94, "byYear": {"2024": [null, null], "2025": [117.1, 172.7], "2026": [140.52, 207.24], "2027": [154.57, 227.96], "2028": [170.03, 250.76], "2029": [187.03, 275.84], "2030": [205.74, 303.42]}}, {"maxKw": 228.0, "byYear": {"2024": [null, null], "2025": [120.0, 177.0], "2026": [144.0, 212.4], "2027": [158.4, 233.64], "2028": [174.24, 257.0], "2029": [191.66, 282.7], "2030": [210.83, 310.97]}}, {"maxKw": 250.07, "byYear": {"2024": [null, null], "2025": [126.6, 181.5], "2026": [151.92, 217.8], "2027": [167.11, 239.58], "2028": [183.82, 263.54], "2029": [202.21, 289.89], "2030": [222.43, 318.88]}}, {"maxKw": 272.13, "byYear": {"2024": [null, null], "2025": [133.6, 186.9], "2026": [160.32, 224.28], "2027": [176.35, 246.71], "2028": [193.99, 271.38], "2029": [213.39, 298.52], "2030": [234.72, 328.37]}}, {"maxKw": 294.2, "byYear": {"2024": [null, null], "2025": [141.0, 192.5], "2026": [169.2, 231.0], "2027": [186.12, 254.1], "2028": [204.73, 279.51], "2029": [225.21, 307.46], "2030": [247.73, 338.21]}}, {"maxKw": 316.26, "byYear": {"2024": [null, null], "2025": [148.7, 198.3], "2026": [178.44, 237.96], "2027": [196.28, 261.76], "2028": [215.91, 287.93], "2029": [237.5, 316.72], "2030": [261.25, 348.4]}}, {"maxKw": 338.33, "byYear": {"2024": [null, null], "2025": [156.9, 204.2], "2026": [188.28, 245.04], "2027": [207.11, 269.54], "2028": [227.82, 296.5], "2029": [250.6, 326.15], "2030": [275.66, 358.76]}}, {"maxKw": 367.75, "byYear": {"2024": [null, null], "2025": [165.5, 210.4], "2026": [198.6, 252.48], "2027": [218.46, 277.73], "2028": [240.31, 305.5], "2029": [264.34, 336.05], "2030": [290.77, 369.66]}}, {"maxKw": null, "byYear": {"2024": [null, null], "2025": [174.6, 216.7], "2026": [209.52, 260.04], "2027": [230.47, 286.04], "2028": [253.52, 314.65], "2029": [278.87, 346.11], "2030": [306.76, 380.72]}}]}, {"maxCm3": null, "bands": [{"maxKw": 51.48, "byYear": {"2024": [null, null], "2025": [137.11, 180.24], "2026": [164.53, 216.29], "2027": [180.99, 237.92], "2028": [199.08, 261.71], "2029": [218.99, 287.88], "2030": [240.89, 316.67]}}, {"maxKw": 73.55, "byYear": {"2024": [null, null], "2025": [137.11, 180.24], "2026": [164.53, 216.29], "2027": [180.99, 237.92], "2028": [199.08, 261.71], "2029": [218.99, 287.88], "2030": [240.89, 316.67]}}, {"maxKw": 95.61, "byYear": {"2024": [null, null], "2025": [137.11, 180.24], "2026": [164.53, 216.29], "2027": [180.99, 237.92], "2028": [199.08, 261.71], "2029": [218.99, 287.88], "2030": [240.89, 316.67]}}, {"maxKw": 117.68, "byYear": {"2024": [null, null], "2025": [137.11, 180.24], "2026": [164.53, 216.29], "2027": [180.99, 237.92], "2028": [199.08, 261.71], "2029": [218.99, 287.88], "2030": [240.89, 316.67]}}, {"maxKw": 139.75, "byYear": {"2024": [null, null], "2025": [139.4, 182.9], "2026": [167.28, 219.48], "2027": [184.01, 241.43], "2028": [202.41, 265.57], "2029": [222.65, 292.13], "2030": [244.91, 321.34]}}, {"maxKw": 161.81, "byYear": {"2024": [null, null], "2025": [141.8, 185.7], "2026": [170.16, 222.84], "2027": [187.18, 245.12], "2028": [205.89, 269.64], "2029": [226.48, 296.6], "2030": [249.13, 326.26]}}, {"maxKw": 183.88, "byYear": {"2024": [null, null], "2025": [144.2, 188.5], "2026": [173.04, 226.2], "2027": [190.34, 248.82], "2028": [209.38, 273.7], "2029": [230.32, 301.07], "2030": [253.35, 331.18]}}, {"maxKw": 205.94, "byYear": {"2024": [null, null], "2025": [147.1, 192.8], "2026": [176.52, 231.36], "2027": [194.17, 254.5], "2028": [213.59, 279.95], "2029": [234.95, 307.94], "2030": [258.44, 338.73]}}, {"maxKw": 228.0, "byYear": {"2024": [null, null], "2025": [150.0, 197.2], "2026": [180.0, 236.64], "2027": [198.0, 260.3], "2028": [217.8, 286.33], "2029": [239.58, 314.97], "2030": [263.54, 346.46]}}, {"maxKw": 250.07, "byYear": {"2024": [null, null], "2025": [155.3, 208.0], "2026": [186.36, 249.6], "2027": [205.0, 274.56], "2028": [225.5, 302.02], "2029": [248.05, 332.22], "2030": [272.85, 365.44]}}, {"maxKw": 272.13, "byYear": {"2024": [null, null], "2025": [160.73, 219.5], "2026": [192.88, 263.4], "2027": [212.16, 289.74], "2028": [233.38, 318.71], "2029": [256.72, 350.59], "2030": [282.39, 385.64]}}, {"maxKw": 294.2, "byYear": {"2024": [null, null], "2025": [166.4, 231.6], "2026": [199.68, 277.92], "2027": [219.65, 305.71], "2028": [241.61, 336.28], "2029": [265.77, 369.91], "2030": [292.35, 406.9]}}, {"maxKw": 316.26, "byYear": {"2024": [null, null], "2025": [172.2, 244.3], "2026": [206.64, 293.16], "2027": [227.3, 322.48], "2028": [250.03, 354.72], "2029": [275.04, 390.2], "2030": [302.54, 429.22]}}, {"maxKw": 338.33, "byYear": {"2024": [null, null], "2025": [178.2, 257.8], "2026": [213.84, 309.36], "2027": [235.22, 340.3], "2028": [258.75, 374.33], "2029": [284.62, 411.76], "2030": [313.08, 452.93]}}, {"maxKw": 367.75, "byYear": {"2024": [null, null], "2025": [184.4, 272.0], "2026": [221.28, 326.4], "2027": [243.41, 359.04], "2028": [267.75, 394.94], "2029": [294.52, 434.44], "2030": [323.98, 477.88]}}, {"maxKw": null, "byYear": {"2024": [null, null], "2025": [190.9, 286.9], "2026": [229.08, 344.28], "2027": [251.99, 378.71], "2028": [277.19, 416.58], "2029": [304.91, 458.24], "2030": [335.4, 504.06]}}]}];

// Та же таблица для электро / гибрид последовательного типа, личное пользование
// (раздел I, п.3 того же документа) — по мощности, объём двигателя не участвует.
const UTIL_EV_PERSONAL = [{"maxKw": 58.84, "byYear": {"2024": [null, null], "2025": [0.17, 0.26], "2026": [0.17, 0.26], "2027": [0.17, 0.26], "2028": [0.17, 0.26], "2029": [0.17, 0.26], "2030": [0.17, 0.26]}}, {"maxKw": 73.55, "byYear": {"2024": [null, null], "2025": [41.3, 68.4], "2026": [49.56, 82.08], "2027": [54.52, 90.29], "2028": [59.97, 99.32], "2029": [65.96, 109.25], "2030": [72.56, 120.17]}}, {"maxKw": 95.61, "byYear": {"2024": [null, null], "2025": [54.9, 79.7], "2026": [65.88, 95.64], "2027": [72.47, 105.2], "2028": [79.71, 115.72], "2029": [87.69, 127.3], "2030": [96.45, 140.03]}}, {"maxKw": 117.68, "byYear": {"2024": [null, null], "2025": [65.0, 92.8], "2026": [78.0, 111.36], "2027": [85.8, 122.5], "2028": [94.38, 134.75], "2029": [103.82, 148.22], "2030": [114.2, 163.04]}}, {"maxKw": 139.75, "byYear": {"2024": [null, null], "2025": [77.0, 108.1], "2026": [92.4, 129.72], "2027": [101.64, 142.69], "2028": [111.8, 156.96], "2029": [122.98, 172.66], "2030": [135.28, 189.92]}}, {"maxKw": 161.81, "byYear": {"2024": [null, null], "2025": [91.4, 126.0], "2026": [109.68, 151.2], "2027": [120.65, 166.32], "2028": [132.71, 182.95], "2029": [145.98, 201.25], "2030": [160.58, 221.37]}}, {"maxKw": 183.88, "byYear": {"2024": [null, null], "2025": [108.3, 146.8], "2026": [129.96, 176.16], "2027": [142.96, 193.78], "2028": [157.25, 213.15], "2029": [172.98, 234.47], "2030": [190.27, 257.92]}}, {"maxKw": 205.94, "byYear": {"2024": [null, null], "2025": [128.3, 171.0], "2026": [153.96, 205.2], "2027": [169.36, 225.72], "2028": [186.29, 248.29], "2029": [204.92, 273.12], "2030": [225.41, 300.43]}}, {"maxKw": 228.0, "byYear": {"2024": [null, null], "2025": [152.0, 199.2], "2026": [182.4, 239.04], "2027": [200.64, 262.94], "2028": [220.7, 289.24], "2029": [242.77, 318.16], "2030": [267.05, 349.98]}}, {"maxKw": 250.07, "byYear": {"2024": [null, null], "2025": [152.0, 199.2], "2026": [182.4, 239.04], "2027": [200.64, 262.94], "2028": [220.7, 289.24], "2029": [242.77, 318.16], "2030": [267.05, 349.98]}}, {"maxKw": 272.13, "byYear": {"2024": [null, null], "2025": [152.0, 199.2], "2026": [182.4, 239.04], "2027": [200.64, 262.94], "2028": [220.7, 289.24], "2029": [242.77, 318.16], "2030": [267.05, 349.98]}}, {"maxKw": 294.2, "byYear": {"2024": [null, null], "2025": [152.0, 199.2], "2026": [182.4, 239.04], "2027": [200.64, 262.94], "2028": [220.7, 289.24], "2029": [242.77, 318.16], "2030": [267.05, 349.98]}}, {"maxKw": 316.26, "byYear": {"2024": [null, null], "2025": [152.0, 199.2], "2026": [182.4, 239.04], "2027": [200.64, 262.94], "2028": [220.7, 289.24], "2029": [242.77, 318.16], "2030": [267.05, 349.98]}}, {"maxKw": 338.33, "byYear": {"2024": [null, null], "2025": [152.0, 199.2], "2026": [182.4, 239.04], "2027": [200.64, 262.94], "2028": [220.7, 289.24], "2029": [242.77, 318.16], "2030": [267.05, 349.98]}}, {"maxKw": 367.75, "byYear": {"2024": [null, null], "2025": [152.0, 199.2], "2026": [182.4, 239.04], "2027": [200.64, 262.94], "2028": [220.7, 289.24], "2029": [242.77, 318.16], "2030": [267.05, 349.98]}}, {"maxKw": null, "byYear": {"2024": [null, null], "2025": [152.0, 199.2], "2026": [182.4, 239.04], "2027": [200.64, 262.94], "2028": [220.7, 289.24], "2029": [242.77, 318.16], "2030": [267.05, 349.98]}}];

// 02.09.2026 (T-122, "юр.лицо давай добавим, потому что физик может купить
// эл авто с мощностью выше 80 квт"). Утильсбор для юр.лиц/коммерческого
// ввоза — та же официальная страница customs.gov.ru, раздел I, п.1 (электро)
// и п.2 (ДВС), сверено напрямую с живой страницы построчно (не по памяти),
// см. TASKS.md T-121 "доп. проверка" за 02.09.2026 — там же зафиксировано,
// что для электро п.1 и п.3(физлицо) совпадают один в один начиная с
// 58,85 кВт, расходятся только в льготной полосе до 58,84 кВт.
const UTIL_ICE_LEGAL = [{"maxCm3": 1000, "bands": [{"maxKw": 51.48, "byYear": {"2024": [null, null], "2025": [12.4, 23], "2026": [14.88, 27.6], "2027": [16.37, 30.36], "2028": [18, 33.4], "2029": [19.81, 36.74], "2030": [21.79, 40.41]}}, {"maxKw": 73.55, "byYear": {"2024": [null, null], "2025": [12.4, 23], "2026": [14.88, 27.6], "2027": [16.37, 30.36], "2028": [18, 33.4], "2029": [19.81, 36.74], "2030": [21.79, 40.41]}}, {"maxKw": 95.61, "byYear": {"2024": [null, null], "2025": [12.4, 23], "2026": [14.88, 27.6], "2027": [16.37, 30.36], "2028": [18, 33.4], "2029": [19.81, 36.74], "2030": [21.79, 40.41]}}, {"maxKw": 117.68, "byYear": {"2024": [null, null], "2025": [12.4, 23], "2026": [14.88, 27.6], "2027": [16.37, 30.36], "2028": [18, 33.4], "2029": [19.81, 36.74], "2030": [21.79, 40.41]}}, {"maxKw": 139.75, "byYear": {"2024": [null, null], "2025": [12.8, 23.69], "2026": [15.36, 28.43], "2027": [16.9, 31.27], "2028": [18.59, 34.4], "2029": [20.44, 37.84], "2030": [22.49, 41.62]}}, {"maxKw": 161.81, "byYear": {"2024": [null, null], "2025": [13.2, 24.4], "2026": [15.84, 29.28], "2027": [17.42, 32.21], "2028": [19.17, 35.43], "2029": [21.08, 38.97], "2030": [23.19, 42.87]}}, {"maxKw": 183.88, "byYear": {"2024": [null, null], "2025": [13.5, 25.1], "2026": [16.2, 30.12], "2027": [17.82, 33.13], "2028": [19.6, 36.45], "2029": [21.56, 40.09], "2030": [23.72, 44.1]}}, {"maxKw": 205.94, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 228, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 250.07, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 272.13, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 294.2, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 316.26, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 338.33, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": 367.75, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23, 40.09], "2030": [25.3, 44.1]}}, {"maxKw": null, "byYear": {"2024": [null, null], "2025": [14.4, 25.1], "2026": [17.28, 30.12], "2027": [19.01, 33.13], "2028": [20.91, 36.45], "2029": [23, 40.09], "2030": [25.3, 44.1]}}]}, {"maxCm3": 2000, "bands": [{"maxKw": 51.48, "byYear": {"2024": [null, null], "2025": [33.37, 58.7], "2026": [40.04, 70.44], "2027": [44.04, 77.48], "2028": [48.45, 85.23], "2029": [53.29, 93.76], "2030": [58.62, 103.13]}}, {"maxKw": 73.55, "byYear": {"2024": [null, null], "2025": [33.37, 58.7], "2026": [40.04, 70.44], "2027": [44.04, 77.48], "2028": [48.45, 85.23], "2029": [53.29, 93.76], "2030": [58.62, 103.13]}}, {"maxKw": 95.61, "byYear": {"2024": [null, null], "2025": [33.37, 58.7], "2026": [40.04, 70.44], "2027": [44.04, 77.48], "2028": [48.45, 85.23], "2029": [53.29, 93.76], "2030": [58.62, 103.13]}}, {"maxKw": 117.68, "byYear": {"2024": [null, null], "2025": [33.37, 58.7], "2026": [40.04, 70.44], "2027": [44.04, 77.48], "2028": [48.45, 85.23], "2029": [53.29, 93.76], "2030": [58.62, 103.13]}}, {"maxKw": 139.75, "byYear": {"2024": [null, null], "2025": [37.5, 62.2], "2026": [45, 74.64], "2027": [49.5, 82.1], "2028": [54.45, 90.31], "2029": [59.9, 99.35], "2030": [65.88, 109.28]}}, {"maxKw": 161.81, "byYear": {"2024": [null, null], "2025": [39.7, 66], "2026": [47.64, 79.2], "2027": [52.4, 87.12], "2028": [57.64, 95.83], "2029": [63.41, 105.42], "2030": [69.75, 115.96]}}, {"maxKw": 183.88, "byYear": {"2024": [null, null], "2025": [42.1, 69.9], "2026": [50.52, 83.88], "2027": [55.57, 92.27], "2028": [61.13, 101.49], "2029": [67.24, 111.64], "2030": [73.97, 122.81]}}, {"maxKw": 205.94, "byYear": {"2024": [null, null], "2025": [47.6, 76.6], "2026": [57.12, 91.92], "2027": [62.83, 101.11], "2028": [69.12, 111.22], "2029": [76.03, 122.35], "2030": [83.63, 134.58]}}, {"maxKw": 228, "byYear": {"2024": [null, null], "2025": [53.8, 83.8], "2026": [64.56, 100.56], "2027": [71.02, 110.62], "2028": [78.12, 121.68], "2029": [85.93, 133.85], "2030": [94.52, 147.23]}}, {"maxKw": 250.07, "byYear": {"2024": [null, null], "2025": [60.8, 91.8], "2026": [72.96, 110.16], "2027": [80.26, 121.18], "2028": [88.28, 133.29], "2029": [97.11, 146.62], "2030": [106.82, 161.29]}}, {"maxKw": 272.13, "byYear": {"2024": [null, null], "2025": [69.3, 100.5], "2026": [83.16, 120.6], "2027": [91.48, 132.66], "2028": [100.62, 145.93], "2029": [110.69, 160.52], "2030": [121.75, 176.57]}}, {"maxKw": 294.2, "byYear": {"2024": [null, null], "2025": [79, 110], "2026": [94.8, 132], "2027": [104.28, 145.2], "2028": [114.71, 159.72], "2029": [126.18, 175.69], "2030": [138.8, 193.26]}}, {"maxKw": 316.26, "byYear": {"2024": [null, null], "2025": [90, 120.5], "2026": [108, 144.6], "2027": [118.8, 159.06], "2028": [130.68, 174.97], "2029": [143.75, 192.46], "2030": [158.12, 211.71]}}, {"maxKw": 338.33, "byYear": {"2024": [null, null], "2025": [102.7, 132], "2026": [123.24, 158.4], "2027": [135.56, 174.24], "2028": [149.12, 191.66], "2029": [164.03, 210.83], "2030": [180.44, 231.91]}}, {"maxKw": 367.75, "byYear": {"2024": [null, null], "2025": [117, 144.5], "2026": [140.4, 173.4], "2027": [154.44, 190.74], "2028": [169.88, 209.81], "2029": [186.87, 230.8], "2030": [205.56, 253.87]}}, {"maxKw": null, "byYear": {"2024": [null, null], "2025": [133.4, 158.2], "2026": [160.08, 189.84], "2027": [176.09, 208.82], "2028": [193.7, 229.71], "2029": [213.07, 252.68], "2030": [234.37, 277.94]}}]}, {"maxCm3": 3000, "bands": [{"maxKw": 51.48, "byYear": {"2024": [null, null], "2025": [93.77, 141.97], "2026": [112.52, 170.36], "2027": [123.78, 187.4], "2028": [136.15, 206.14], "2029": [149.77, 226.75], "2030": [164.75, 249.43]}}, {"maxKw": 73.55, "byYear": {"2024": [null, null], "2025": [93.77, 141.97], "2026": [112.52, 170.36], "2027": [123.78, 187.4], "2028": [136.15, 206.14], "2029": [149.77, 226.75], "2030": [164.75, 249.43]}}, {"maxKw": 95.61, "byYear": {"2024": [null, null], "2025": [93.77, 141.97], "2026": [112.52, 170.36], "2027": [123.78, 187.4], "2028": [136.15, 206.14], "2029": [149.77, 226.75], "2030": [164.75, 249.43]}}, {"maxKw": 117.68, "byYear": {"2024": [null, null], "2025": [93.77, 141.97], "2026": [112.52, 170.36], "2027": [123.78, 187.4], "2028": [136.15, 206.14], "2029": [149.77, 226.75], "2030": [164.75, 249.43]}}, {"maxKw": 139.75, "byYear": {"2024": [null, null], "2025": [96.11, 144], "2026": [115.34, 172.8], "2027": [126.87, 190.08], "2028": [139.56, 209.09], "2029": [153.51, 230], "2030": [168.87, 253]}}, {"maxKw": 161.81, "byYear": {"2024": [null, null], "2025": [98.5, 145.9], "2026": [118.2, 175.08], "2027": [130.02, 192.59], "2028": [143.02, 211.85], "2029": [157.32, 233.03], "2030": [173.06, 256.33]}}, {"maxKw": 183.88, "byYear": {"2024": [null, null], "2025": [100.1, 148], "2026": [120.12, 177.6], "2027": [132.13, 195.36], "2028": [145.35, 214.9], "2029": [159.88, 236.39], "2030": [175.87, 260.02]}}, {"maxKw": 205.94, "byYear": {"2024": [null, null], "2025": [105, 152.5], "2026": [126, 183], "2027": [138.6, 201.3], "2028": [152.46, 221.43], "2029": [167.71, 243.57], "2030": [184.48, 267.93]}}, {"maxKw": 228, "byYear": {"2024": [null, null], "2025": [109.2, 157.1], "2026": [131.04, 188.52], "2027": [144.14, 207.37], "2028": [158.56, 228.11], "2029": [174.41, 250.92], "2030": [191.86, 276.01]}}, {"maxKw": 250.07, "byYear": {"2024": [null, null], "2025": [113.6, 161.4], "2026": [136.32, 193.68], "2027": [149.95, 213.05], "2028": [164.95, 234.35], "2029": [181.44, 257.79], "2030": [199.59, 283.57]}}, {"maxKw": 272.13, "byYear": {"2024": [null, null], "2025": [118.1, 165.9], "2026": [141.72, 199.08], "2027": [155.89, 218.99], "2028": [171.48, 240.89], "2029": [188.63, 264.98], "2030": [207.49, 291.47]}}, {"maxKw": 294.2, "byYear": {"2024": [null, null], "2025": [122.9, 170.6], "2026": [147.48, 204.72], "2027": [162.23, 225.19], "2028": [178.45, 247.71], "2029": [196.3, 272.48], "2030": [215.93, 299.73]}}, {"maxKw": 316.26, "byYear": {"2024": [null, null], "2025": [127.8, 175.4], "2026": [153.36, 210.48], "2027": [168.7, 231.53], "2028": [185.57, 254.68], "2029": [204.12, 280.15], "2030": [224.53, 308.16]}}, {"maxKw": 338.33, "byYear": {"2024": [null, null], "2025": [132.9, 180.3], "2026": [159.48, 216.36], "2027": [175.43, 238], "2028": [192.97, 261.8], "2029": [212.27, 287.98], "2030": [233.49, 316.77]}}, {"maxKw": 367.75, "byYear": {"2024": [null, null], "2025": [138.2, 185.3], "2026": [165.84, 222.36], "2027": [182.42, 244.6], "2028": [200.67, 269.06], "2029": [220.73, 295.96], "2030": [242.81, 325.56]}}, {"maxKw": null, "byYear": {"2024": [null, null], "2025": [143.7, 190.5], "2026": [172.44, 228.6], "2027": [189.68, 251.46], "2028": [208.65, 276.61], "2029": [229.52, 304.27], "2030": [252.47, 334.69]}}]}, {"maxCm3": 3500, "bands": [{"maxKw": 51.48, "byYear": {"2024": [null, null], "2025": [107.67, 164.84], "2026": [129.2, 197.81], "2027": [142.12, 217.59], "2028": [156.34, 239.35], "2029": [171.97, 263.28], "2030": [189.17, 289.61]}}, {"maxKw": 73.55, "byYear": {"2024": [null, null], "2025": [107.67, 164.84], "2026": [129.2, 197.81], "2027": [142.12, 217.59], "2028": [156.34, 239.35], "2029": [171.97, 263.28], "2030": [189.17, 289.61]}}, {"maxKw": 95.61, "byYear": {"2024": [null, null], "2025": [107.67, 164.84], "2026": [129.2, 197.81], "2027": [142.12, 217.59], "2028": [156.34, 239.35], "2029": [171.97, 263.28], "2030": [189.17, 289.61]}}, {"maxKw": 117.68, "byYear": {"2024": [null, null], "2025": [107.67, 164.84], "2026": [129.2, 197.81], "2027": [142.12, 217.59], "2028": [156.34, 239.35], "2029": [171.97, 263.28], "2030": [189.17, 289.61]}}, {"maxKw": 139.75, "byYear": {"2024": [null, null], "2025": [109.8, 166.7], "2026": [131.76, 200.04], "2027": [144.94, 220.04], "2028": [159.43, 242.05], "2029": [175.37, 266.25], "2030": [192.91, 292.88]}}, {"maxKw": 161.81, "byYear": {"2024": [null, null], "2025": [112, 168.5], "2026": [134.4, 202.2], "2027": [147.84, 222.42], "2028": [162.62, 244.66], "2029": [178.89, 269.13], "2030": [196.78, 296.04]}}, {"maxKw": 183.88, "byYear": {"2024": [null, null], "2025": [114.3, 170.3], "2026": [137.16, 204.36], "2027": [150.88, 224.8], "2028": [165.96, 247.28], "2029": [182.56, 272], "2030": [200.82, 299.2]}}, {"maxKw": 205.94, "byYear": {"2024": [null, null], "2025": [117.1, 172.7], "2026": [140.52, 207.24], "2027": [154.57, 227.96], "2028": [170.03, 250.76], "2029": [187.03, 275.84], "2030": [205.74, 303.42]}}, {"maxKw": 228, "byYear": {"2024": [null, null], "2025": [120, 177], "2026": [144, 212.4], "2027": [158.4, 233.64], "2028": [174.24, 257], "2029": [191.66, 282.7], "2030": [210.83, 310.97]}}, {"maxKw": 250.07, "byYear": {"2024": [null, null], "2025": [126.6, 181.5], "2026": [151.92, 217.8], "2027": [167.11, 239.58], "2028": [183.82, 263.54], "2029": [202.21, 289.89], "2030": [222.43, 318.88]}}, {"maxKw": 272.13, "byYear": {"2024": [null, null], "2025": [133.6, 186.9], "2026": [160.32, 224.28], "2027": [176.35, 246.71], "2028": [193.99, 271.38], "2029": [213.39, 298.52], "2030": [234.72, 328.37]}}, {"maxKw": 294.2, "byYear": {"2024": [null, null], "2025": [141, 192.5], "2026": [169.2, 231], "2027": [186.12, 254.1], "2028": [204.73, 279.51], "2029": [225.21, 307.46], "2030": [247.73, 338.21]}}, {"maxKw": 316.26, "byYear": {"2024": [null, null], "2025": [148.7, 198.3], "2026": [178.44, 237.96], "2027": [196.28, 261.76], "2028": [215.91, 287.93], "2029": [237.5, 316.72], "2030": [261.25, 348.4]}}, {"maxKw": 338.33, "byYear": {"2024": [null, null], "2025": [156.9, 204.2], "2026": [188.28, 245.04], "2027": [207.11, 269.54], "2028": [227.82, 296.5], "2029": [250.6, 326.15], "2030": [275.66, 358.76]}}, {"maxKw": 367.75, "byYear": {"2024": [null, null], "2025": [165.5, 210.4], "2026": [198.6, 252.48], "2027": [218.46, 277.73], "2028": [240.31, 305.5], "2029": [264.34, 336.05], "2030": [290.77, 369.66]}}, {"maxKw": null, "byYear": {"2024": [null, null], "2025": [174.6, 216.7], "2026": [209.52, 260.04], "2027": [230.47, 286.04], "2028": [253.52, 314.65], "2029": [278.87, 346.11], "2030": [306.76, 380.72]}}]}, {"maxCm3": null, "bands": [{"maxKw": 51.48, "byYear": {"2024": [null, null], "2025": [137.11, 180.24], "2026": [164.53, 216.29], "2027": [180.99, 237.92], "2028": [199.08, 261.71], "2029": [218.99, 287.88], "2030": [240.89, 316.67]}}, {"maxKw": 73.55, "byYear": {"2024": [null, null], "2025": [137.11, 180.24], "2026": [164.53, 216.29], "2027": [180.99, 237.92], "2028": [199.08, 261.71], "2029": [218.99, 287.88], "2030": [240.89, 316.67]}}, {"maxKw": 95.61, "byYear": {"2024": [null, null], "2025": [137.11, 180.24], "2026": [164.53, 216.29], "2027": [180.99, 237.92], "2028": [199.08, 261.71], "2029": [218.99, 287.88], "2030": [240.89, 316.67]}}, {"maxKw": 117.68, "byYear": {"2024": [null, null], "2025": [137.11, 180.24], "2026": [164.53, 216.29], "2027": [180.99, 237.92], "2028": [199.08, 261.71], "2029": [218.99, 287.88], "2030": [240.89, 316.67]}}, {"maxKw": 139.75, "byYear": {"2024": [null, null], "2025": [139.4, 182.9], "2026": [167.28, 219.48], "2027": [184.01, 241.43], "2028": [202.41, 265.57], "2029": [222.65, 292.13], "2030": [244.91, 321.34]}}, {"maxKw": 161.81, "byYear": {"2024": [null, null], "2025": [141.8, 185.7], "2026": [170.16, 222.84], "2027": [187.18, 245.12], "2028": [205.89, 269.64], "2029": [226.48, 296.6], "2030": [249.13, 326.26]}}, {"maxKw": 183.88, "byYear": {"2024": [null, null], "2025": [144.2, 188.5], "2026": [173.04, 226.2], "2027": [190.34, 248.82], "2028": [209.38, 273.7], "2029": [230.32, 301.07], "2030": [253.35, 331.18]}}, {"maxKw": 205.94, "byYear": {"2024": [null, null], "2025": [147.1, 192.8], "2026": [176.52, 231.36], "2027": [194.17, 254.5], "2028": [213.59, 279.95], "2029": [234.95, 307.94], "2030": [258.44, 338.73]}}, {"maxKw": 228, "byYear": {"2024": [null, null], "2025": [150, 197.2], "2026": [180, 236.64], "2027": [198, 260.3], "2028": [217.8, 286.33], "2029": [239.58, 314.97], "2030": [263.54, 346.46]}}, {"maxKw": 250.07, "byYear": {"2024": [null, null], "2025": [155.3, 208], "2026": [186.36, 249.6], "2027": [205, 274.56], "2028": [225.5, 302.02], "2029": [248.05, 332.22], "2030": [272.85, 365.44]}}, {"maxKw": 272.13, "byYear": {"2024": [null, null], "2025": [160.73, 219.5], "2026": [192.88, 263.4], "2027": [212.16, 289.74], "2028": [233.38, 318.71], "2029": [256.72, 350.59], "2030": [282.39, 385.64]}}, {"maxKw": 294.2, "byYear": {"2024": [null, null], "2025": [166.4, 231.6], "2026": [199.68, 277.92], "2027": [219.65, 305.71], "2028": [241.61, 336.28], "2029": [265.77, 369.91], "2030": [292.35, 406.9]}}, {"maxKw": 316.26, "byYear": {"2024": [null, null], "2025": [172.2, 244.3], "2026": [206.64, 293.16], "2027": [227.3, 322.48], "2028": [250.03, 354.72], "2029": [275.04, 390.2], "2030": [302.54, 429.22]}}, {"maxKw": 338.33, "byYear": {"2024": [null, null], "2025": [178.2, 257.8], "2026": [213.84, 309.36], "2027": [235.22, 340.3], "2028": [258.75, 374.33], "2029": [284.62, 411.76], "2030": [313.08, 452.93]}}, {"maxKw": 367.75, "byYear": {"2024": [null, null], "2025": [184.4, 272], "2026": [221.28, 326.4], "2027": [243.41, 359.04], "2028": [267.75, 394.94], "2029": [294.52, 434.44], "2030": [323.98, 477.88]}}, {"maxKw": null, "byYear": {"2024": [null, null], "2025": [190.9, 286.9], "2026": [229.08, 344.28], "2027": [251.99, 378.71], "2028": [277.19, 416.58], "2029": [304.91, 458.24], "2030": [335.4, 504.06]}}]}];

// Электро/гибрид (юрлицо) — совпадает с UTIL_EV_PERSONAL начиная с 58,85 кВт
// (сверено построчно с живой страницы), расходится только в льготной
// полосе до 58,84 кВт, где у физлица флэт-ставка 0,17/0,26, а у юрлица —
// обычная прогрессия. Берём копию личной таблицы и подменяем первую полосу.
const UTIL_EV_LEGAL = JSON.parse(JSON.stringify(UTIL_EV_PERSONAL));
UTIL_EV_LEGAL[0] = {"maxKw": 58.84, "byYear": {"2024": [null, null], "2025": [33.37, 58.7], "2026": [40.04, 70.44], "2027": [44.05, 77.48], "2028": [48.45, 85.23], "2029": [53.3, 93.76], "2030": [58.63, 103.13]}};

// Пошлина (ЕТТ ЕАЭС, Решение №54 от 16.07.2012, коммерческий ввоз юрлицом)
// — только бензиновый двигатель (ТН ВЭД 8703 21-24), сверено по drom.ru
// (правильно отрендеренная, не битая кодировка страница — исходные числа
// совпадают с общеизвестной таблицей ЕТТ, её же приводят calcus.ru,
// terminalzm.ru и другие калькуляторы растаможки). Дизель (8703 31-33)
// и гибрид отдельно НЕ сверены — считаются по этой же бензиновой таблице
// как приближение, честно помечено в интерфейсе. Формат банда: [maxCm3,
// ставка €/см³] по возрастанию, последний с maxCm3=Infinity — открытый.
const DUTY_LEGAL_ICE = {
  lt3: { pct: 0.25, bands: [[1000, 1], [1500, 1.1], [1800, 1.25], [2300, 1.8], [3000, 1.8], [Infinity, 2.35]] },
  '3-7': { pct: 0.25, bands: [[1000, 0.45], [1500, 0.5], [1800, 0.45], [3000, 0.55], [Infinity, 1]] },
  gt7: { pct: null, bands: [[1000, 1.4], [1500, 1.5], [1800, 1.6], [3000, 2.2], [Infinity, 3.2]] },
};

function rateFromCm3Bands(bands, cm3) {
  for (const [max, rate] of bands) { if (cm3 <= max) return rate; }
  return bands[bands.length - 1][1];
}

// Пошлина для юрлица (ДВС/гибрид): для lt3/3-7 — БОЛЬШЕЕ из (% от стоимости)
// и (минимальная ставка €/см³), как и у физлица до 3 лет; для gt7 — чистая
// ставка €/см³ без %, стоимость авто не нужна.
function dutyLegalIceEur(ageBucketLegal, valueEur, cm3) {
  const cfg = DUTY_LEGAL_ICE[ageBucketLegal];
  const rate = rateFromCm3Bands(cfg.bands, cm3);
  if (cfg.pct === null) return cm3 * rate;
  return Math.max(valueEur * cfg.pct, cm3 * rate);
}

// В отличие от физлица (упрощённый порядок — только пошлина+утильсбор),
// юрлицо при коммерческом ввозе платит полный стандартный набор: пошлина +
// акциз (НК РФ ст.193, применяется независимо от типа ввозящего) + НДС 22%
// от (стоимость+пошлина+акциз). Возвращает разбивку, а не только сумму —
// нужно показать все 3 строки отдельно в интерфейсе.
function dutyLegalIceRub(ageBucketLegal, priceRub, cm3, hp) {
  const valueEur = priceRub / EUR_RATE;
  const dutyRub = dutyLegalIceEur(ageBucketLegal, valueEur, cm3) * EUR_RATE;
  const excise = exciseRub(hp);
  const vat = (priceRub + dutyRub + excise) * 0.22;
  return { dutyRub, excise, vat, total: dutyRub + excise + vat };
}

// Пошлина для авто от 3 до 5 лет и старше 5 лет — фиксированная ставка
// €/см³ по диапазону объёма двигателя, стоимость авто не участвует.
function dutyRatePerCm3(age, cm3) {
  const bands3to5 = [[1000,1.5],[1500,1.7],[1800,2.5],[2300,2.7],[3000,3],[Infinity,3.6]];
  const bandsOver5 = [[1000,3],[1500,3.2],[1800,3.5],[2300,4.8],[3000,5],[Infinity,5.7]];
  const bands = age === '3-5' ? bands3to5 : bandsOver5;
  for (const [max, rate] of bands) { if (cm3 <= max) return rate; }
  return bands[bands.length - 1][1];
}

// Пошлина для авто до 3 лет — применяется БОЛЬШЕЕ из (% от стоимости) и
// (минимальная ставка €/см³) — так прямо указано в Решении №107.
function dutyEurUnder3(valueEur, cm3) {
  const bands = [
    [8500, 0.54, 2.5],
    [16700, 0.48, 3.5],
    [42300, 0.48, 5.5],
    [84500, 0.48, 7.5],
    [169000, 0.48, 15],
    [Infinity, 0.48, 20],
  ];
  for (const [max, pct, minRate] of bands) {
    if (valueEur <= max) return Math.max(valueEur * pct, cm3 * minRate);
  }
}

const HP_TO_KW = 1 / 1.35962; // л.с. -> кВт, обратный коэффициент из самого документа ФТС (160 л.с. = 117,68 кВт)
const KW_TO_HP = 1.35962;

// РЕКОНСТРУКЦИЯ, НЕ ОФИЦИАЛЬНАЯ ФОРМУЛА (01.09.2026, по запросу пользователя
// "расчет электричек давай сделаем"). Решение №107 для чистых электромобилей
// (ТН ВЭД 8703 80 000, физлицо, личное пользование) прямо говорит только
// "пошлина в виде совокупного таможенного платежа" — без формулы внутри
// самого документа. Решения №39/№111/№35, на которые мы раньше ссылались
// как на возможный источник формулы, оказались НЕ про это — №39 про квоты
// беспощлинного ввоза для граждан Беларуси/Армении/Киргизии и вообще
// утратило силу 08.12.2023, №35 про снятие ограничений на уже льготно
// ввезённые машины. К формуле для рядового ввоза физлицом отношения не
// имеют — проверено напрямую по текстам (eec.eaeunion.org, alta.ru).
//
// Ниже — реконструкция по независимо совпадающим разборам таможенных
// брокеров (ucsol.ru, moscowteslaclub.ru и др.): пошлина 15% от таможенной
// стоимости + акциз по мощности (НК РФ ст.193 п.1 пп.27-33, ставки по
// диапазону мощности) + НДС 22% от (стоимость + пошлина + акциз). Утильсбор
// сюда не входит — он уже считается отдельно (UTIL_EV_PERSONAL выше) и
// это часть, подтверждённая напрямую по customs.gov.ru, а не реконструкция.
// НЕ включён таможенный сбор за операции (обычно несколько тысяч ₽,
// зависит от стоимости) — точную таблицу не сверяли, отдельно не считаем,
// чтобы не плодить ещё одну неподтверждённую цифру.
//
// Ставки акциза — НК РФ ст.193, диапазоны мощности официальные (сверены
// по тексту закона), сами суммы где удалось — ставки на 2026 год (индексация
// Федеральным законом №425-ФЗ от 28.11.2025), где НЕ удалось подтвердить
// ставку именно на 2026 — взята последняя подтверждённая (2025 год),
// то есть это, вероятно, НЕДООЦЕНКА для диапазонов 200-300, 400-500,
// свыше 500 л.с. — отмечено в комментарии к каждой строке.
const EXCISE_RUB_PER_HP = [
  { maxHp: 90, rate: 0 },
  { maxHp: 150, rate: 64 }, // 2026 год, подтверждено
  { maxHp: 200, rate: 613 }, // 2026 год, подтверждено
  { maxHp: 300, rate: 940 }, // ставка 2025 года — 2026 не подтверждена, вероятно занижено
  { maxHp: 400, rate: 1711 }, // 2026 год, подтверждено
  { maxHp: 500, rate: 1659 }, // ставка 2025 года — 2026 не подтверждена, вероятно занижено
  { maxHp: null, rate: 1713 }, // ставка 2025 года — 2026 не подтверждена, вероятно занижено
];

function exciseRub(hp) {
  const band = findBand(EXCISE_RUB_PER_HP, hp, 'maxHp');
  return hp * band.rate;
}

// Реконструированный СТП для электромобиля: пошлина 15% + акциз + НДС 22%.
// hp здесь — обязательно л.с. (не кВт), т.к. НК РФ считает акциз в л.с.
function electricDutyRub(priceRub, hp) {
  const customsDuty = priceRub * 0.15;
  const excise = exciseRub(hp);
  const vatBase = priceRub + customsDuty + excise;
  const vat = vatBase * 0.22;
  return customsDuty + excise + vat;
}

// Ищет первую полосу, где value <= порог (null-порог = последняя, безлимитная полоса).
// Полосы в таблицах отсортированы по возрастанию порога — так же, как в оригинале ФТС.
function findBand(bands, value, key) {
  for (const b of bands) {
    if (b[key] === null || value <= b[key]) return b;
  }
  return bands[bands.length - 1];
}

// Утильсбор по официальной таблице (не только льготная ставка — см. комментарий
// выше про уточнение T-116). ageKey: 0 = "новое" (наш возраст "до 3 лет"),
// 1 = "старше 3 лет" (наши "3-5" и "старше 5" — в таблице ФТС это ОДНА категория,
// отдельной строки для "старше 5 лет" в ней нет).
// importerType: 'physical' (по умолчанию) — таблицы п.3/п.4 (личное
// пользование); 'legal' — таблицы п.1/п.2 (общая/коммерческая), T-122.
// forceYear — см. комментарий у utilFeeTruckRub() выше, тот же смысл.
function utilFeeRub(age, engineType, cm3, kw, importerType, forceYear) {
  const year = forceYear || String(Math.max(2025, Math.min(2030, new Date().getFullYear())));
  const ageKey = age === 'lt3' ? 0 : 1;
  const isLegal = importerType === 'legal';

  const iceTable = isLegal ? UTIL_ICE_LEGAL : UTIL_ICE_PERSONAL;
  const evTable = isLegal ? UTIL_EV_LEGAL : UTIL_EV_PERSONAL;
  const powerBands = engineType === 'ice'
    ? findBand(iceTable, cm3, 'maxCm3').bands
    : evTable;

  const band = findBand(powerBands, kw, 'maxKw');
  const pair = band.byYear[year];
  const coef = pair ? pair[ageKey] : null;
  return coef === null ? null : 20000 * coef;
}

function fmtRub(n) {
  return Math.round(n).toLocaleString('ru-RU') + ' ₽';
}

function calcCustoms() {
  const vehicleCategory = document.getElementById('calcVehicleCategory').value; // 'm1' | 'n1'
  const importerType = document.getElementById('calcImporterType').value; // 'physical' | 'legal'
  const isLegal = importerType === 'legal';
  // T-127: предпросмотр утильсбора по столбцу "2027" тех же таблиц —
  // ничего не меняет в обычном расчёте, пока чекбокс не включён явно.
  const preview2027 = document.getElementById('calcPreview2027').checked;
  const utilYear = preview2027 ? '2027' : undefined;
  // T-128: три независимых чекбокса "учитывать доставку/комиссию
  // экспортёра/комиссию импортёра" — все включены по умолчанию, поведение
  // без изменений, пока пользователь явно не выключит что-то из них.
  const includeDelivery = document.getElementById('calcIncludeDelivery').checked;
  const includeExporterCommission = document.getElementById('calcIncludeExporterCommission').checked;
  const includeImporterCommission = document.getElementById('calcIncludeImporterCommission').checked;
  const includeBroker = document.getElementById('calcIncludeBroker').checked;
  // T-151 (03.09.2026, по запросу пользователя: "добавляем пункт комиссия
  // оплаты инвойса, так же с двумя тумблерами, по умолчанию отключены") —
  // в отличие от Delivery/ExporterCommission/ImporterCommission/Broker
  // выше (включены по умолчанию), этот пункт ВЫКЛЮЧЕН по умолчанию —
  // редкий/не всем нужный платёж (комиссия платёжного агента за проведение
  // оплаты продавцу), не должен маячить у всех сразу. Ставка по умолчанию
  // (3% от стоимости авто, INVOICE_COMMISSION_RATE ниже) — цифра от
  // пользователя, НЕ сверена мной по официальному/рыночному источнику (в
  // отличие от EXPORTER_COMMISSION_RATE=6%, которая тоже от пользователя,
  // но давно в проекте и не переспрашивалась заново) — честно помечено в
  // строке расшифровки, см. invoiceCommissionLine() ниже.
  const includeInvoiceCommission = document.getElementById('calcIncludeInvoiceCommission').checked;
  // T-131 (02.09.2026, по запросу пользователя: "нужно добавить самому
  // ставить значения: доставка, комиссия импортера, экспортера, услуги
  // брокера") — необязательные поля "своя сумма" рядом с каждым чекбоксом
  // выше. NaN — это сигнал "поле не заполнено, брать нашу оценку", а не 0
  // (0 — валидное значение, которое можно указать явно, например
  // "доставку уже оплатил, не считать"). T-134 (02.09.2026, по запросу
  // пользователя: "в окошках своя сумма добавить выбор валюты, при выборе
  // валюты евро и доллара добавить окошка ручного ввода курса") —
  // overrideAmountRub() теперь сама учитывает выбранную валюту и
  // (для €/$) свой курс, если он задан, см. функцию выше.
  const deliveryOverride = overrideAmountRub('Delivery');
  const exporterCommissionOverride = overrideAmountRub('ExporterCommission');
  const importerCommissionOverride = overrideAmountRub('ImporterCommission');
  const brokerOverride = overrideAmountRub('Broker');
  const invoiceCommissionOverride = overrideAmountRub('InvoiceCommission');
  // T-151 (мид-тёрн уточнение: "тут нужно на выбор либо процент либо в
  // валюте ручной ввод") — режим "своей суммы" для комиссии оплаты
  // инвойса: 'percent' (свой % от стоимости авто вместо дефолтных 3%)
  // или 'amount' (фиксированная сумма в валюте — тот же invoiceCommissionOverride
  // выше). Единственное override-поле в калькуляторе с таким выбором.
  const invoiceCommissionModeEl = document.getElementById('calcInvoiceCommissionOverrideMode');
  const invoiceCommissionMode = invoiceCommissionModeEl ? invoiceCommissionModeEl.value : 'amount';
  // T-152: читаем свой процент, только если тумблер "Своя сумма" реально
  // включён — иначе (см. комментарий у overrideAmountRub()) оставшееся в
  // скрытом поле число молча продолжало бы влиять на расчёт.
  const invoiceCommissionUseOverrideEl = document.getElementById('calcInvoiceCommissionUseOverride');
  const invoiceCommissionUseOverride = invoiceCommissionUseOverrideEl ? invoiceCommissionUseOverrideEl.checked : true;
  const invoiceCommissionPercentInput = invoiceCommissionUseOverride
    ? parseFloat(document.getElementById('calcInvoiceCommissionOverridePercent').value)
    : NaN;
  const country = document.getElementById('calcCountry').value;
  const age = document.getElementById('calcAge').value; // lt3 | 3-5 | 5-7 | gt7
  const cm3 = parseFloat(document.getElementById('calcVolume').value);
  const engineType = document.getElementById('calcEngineType').value;
  const powerInput = parseFloat(document.getElementById('calcPower').value);
  const powerUnit = document.getElementById('calcPowerUnit').value; // 'hp' или 'kw'
  const kw = powerUnit === 'kw' ? powerInput : powerInput * HP_TO_KW;
  const priceInput = parseFloat(document.getElementById('calcValue').value);
  const currency = document.getElementById('calcCurrency').value;
  // T-129 (02.09.2026, фикс по просьбе пользователя): раньше этот чекбокс
  // обнулял priceRub целиком, из-за чего расчёт мог заблокироваться там,
  // где цена математически обязательна (юрлицо — НДС, электро, до 3 лет,
  // Европа — комиссия экспортёра) — снятая галочка не отменяет то, что
  // пошлина/НДС/сбор реально считаются от цены, это не вопрос удобства
  // отображения. Теперь priceRub всегда считается из введённого значения
  // (если оно есть) — расчёт идёт как обычно, пошлина/НДС/сбор всегда
  // верные. Конвертация — priceCurrencyToRub() (курс ЦБ РФ + ручная
  // надбавка пользователя для EUR/USD, см. PRICE_RATE_MARKUP_RUB выше) —
  // ТОЛЬКО для стоимости самой машины, не для доставки и прочих сумм.
  const usePrice = document.getElementById('calcUsePrice').checked;
  const priceRub = priceInput ? priceCurrencyToRub(priceInput, currency) : 0;
  // T-130 (02.09.2026, по запросу пользователя: "при расчете калькулятора
  // прибавлять стоимость авто к таможенным платежам, при снятой галочке
  // убирать") — чекбокс теперь управляет ДВУМЯ вещами: строкой "Стоимость
  // авто: ..." в расшифровке (как в T-129) И тем, прибавляется ли цена
  // авто к итоговой сумме сверху таможенных платежей (пошлина+утильсбор+
  // сбор+доставка+комиссии+брокер). Раньше цена в итог не прибавлялась
  // вообще, только влияла на пошлину/НДС через математику формул (для тех
  // категорий, где она нужна) — теперь по явной просьбе пользователя
  // добавляется как отдельное слагаемое, регулируется той же галочкой.
  const priceForTotal = usePrice ? priceRub : 0;
  // T-136 (02.09.2026, по запросу пользователя: "цена авто в калькуляторе
  // остается для расчета пошлины, и еще дополнительно в ручную водить
  // стоимость нужно все таки, в случае если таможенная оценка ниже
  // стоимости авто, такое тоже бывает") — таможня считает пошлину/НДС/
  // акциз/сбор от таможенной стоимости, а не от того, что реально
  // заплачено продавцу — эти два числа обычно совпадают, но не всегда
  // (в т.ч. может быть ниже цены авто). Отдельное необязательное поле
  // "Таможенная стоимость" — если заполнено, используется ВМЕСТО цены
  // авто для всей налоговой математики (пошлина/акциз/НДС/таможенный
  // сбор). "Стоимость авто" при этом не трогается — она по-прежнему
  // участвует в итоговой сумме (T-130) и в комиссии экспортёра (это
  // процент от реальной цены сделки, не от таможенной оценки). Поле
  // пустое — поведение не меняется, всё считается от цены авто, как
  // раньше. Валюта/свой курс работают так же, как у override-полей
  // T-134 — тот же overrideAmountRub()/toggleOverrideRateRow().
  // T-147 (03.09.2026, по запросу пользователя, со скриншотом: "сделать
  // тумблер и совсем убрать окно про курс") — раньше это поле было
  // единственным override-полем без чекбокса "Учитывать" (не требовался —
  // поле само optional, пусто просто не влияло). Теперь у него тоже есть
  // тумблер (по умолчанию ВЫКЛЮЧЕН, в отличие от остальных override-полей
  // ниже) — если выключен, оставшееся в скрытом поле число (если
  // пользователь что-то вводил, затем выключил тумблер) игнорируется, не
  // просто визуально прячется, но и не участвует в расчёте.
  const includeCustomsValue = document.getElementById('calcIncludeCustomsValue').checked;
  const customsValueOverride = includeCustomsValue ? overrideAmountRub('CustomsValue') : NaN;
  const dutyBaseRub = !isNaN(customsValueOverride) ? customsValueOverride : priceRub;

  // T-142 (03.09.2026, по запросу пользователя: "добавить в калькулятор
  // строку Таможня ЕАЭС с переключателем, по умолчанию выключен, когда
  // включен считается по Таможне ЕАЭС 24%, и оставить ввод вручную, выбор
  // валют и рубли можно вводить") — выключено по умолчанию, ничего не
  // меняет в обычном расчёте. Включено — заменяет ВЕСЬ обычный расчёт
  // пошлины (для юрлица/электро — вместе с акцизом и НДС, см. ниже) на
  // плоские 24% от СТОИМОСТИ АВТО (priceRub, не dutyBaseRub — пользователь
  // явно сказал "от стоимости авто", не от отдельно указанной таможенной
  // стоимости). Пустое поле "своя сумма" — 24% от цены авто; заполнено —
  // это готовая сумма пошлины целиком (не умножается на 24% дополнительно).
  // Утильсбор и таможенный сбор за операции — отдельные платежи, этим
  // переключателем не затрагиваются. "24%" — цифра от пользователя, не
  // сверена мной по официальному источнику ЕАЭС (см. пометку в самой
  // расшифровке расчёта, когда режим включён).
  const eaeuCustoms = document.getElementById('calcIncludeEaeuCustoms').checked;
  const eaeuCustomsOverride = overrideAmountRub('EaeuCustoms');

  const labelEl = document.querySelector('#calcResultBlock .calc-label');
  const resultEl = document.getElementById('calcResult');
  const breakdownEl = document.getElementById('calcBreakdown');

  if (eaeuCustoms && isNaN(eaeuCustomsOverride) && !priceRub) {
    labelEl.textContent = 'Для расчёта по «Таможня ЕАЭС» (24%) укажите стоимость авто — или впишите готовую сумму пошлины вручную в поле «Таможня ЕАЭС»';
    resultEl.textContent = '—';
    breakdownEl.innerHTML = '';
    window.calcOfferText = null;
    window.calcOfferShortText = null;
    return;
  }

  // T-124: пикап/грузовик до 5т — отдельная ветка с самого начала, поля и
  // формулы у M1 (легковые) и N1 (грузовые) не пересекаются вообще.
  if (vehicleCategory === 'n1') {
    const fuelType = document.getElementById('calcTruckFuel').value; // 'petrol' | 'diesel'
    const maxMass = parseFloat(document.getElementById('calcTruckMass').value);
    if (!maxMass) {
      labelEl.textContent = 'Выберите массу транспортного средства';
      resultEl.textContent = '—';
      breakdownEl.innerHTML = '';
      window.calcOfferText = null;
      window.calcOfferShortText = null;
      return;
    }
    if (!dutyBaseRub) {
      labelEl.textContent = 'Укажите стоимость авто (или таможенную стоимость, если знаете) — пошлина и НДС для N1 считаются от неё';
      resultEl.textContent = '—';
      breakdownEl.innerHTML = '';
      window.calcOfferText = null;
      window.calcOfferShortText = null;
      return;
    }
    const d = dutyTruckRub(fuelType, dutyBaseRub);
    // T-142: режим "Таможня ЕАЭС" заменяет d.total (пошлина+НДС) целиком.
    const eaeuDutyRub = eaeuCustoms ? (!isNaN(eaeuCustomsOverride) ? eaeuCustomsOverride : priceRub * 0.24) : null;
    const dutyOrEaeuTotal = eaeuCustoms ? eaeuDutyRub : d.total;
    const util = utilFeeTruckRub(age, maxMass, utilYear);
    const deliveryInfo = DELIVERY_FROM[country];
    const delivery = includeDelivery
      ? (!isNaN(deliveryOverride) ? deliveryOverride : toRub(deliveryInfo.amount, deliveryInfo.currency))
      : 0;
    const broker = includeBroker
      ? (!isNaN(brokerOverride) ? brokerOverride : BROKER_SERVICES_RUB)
      : 0;
    const exporterCommission = includeExporterCommission && country === 'europe'
      ? (!isNaN(exporterCommissionOverride) ? exporterCommissionOverride : priceRub * EXPORTER_COMMISSION_RATE)
      : 0;
    const importerCommission = includeImporterCommission
      ? (!isNaN(importerCommissionOverride) ? importerCommissionOverride : IMPORTER_COMMISSION_RUB)
      : 0;
    const invoiceCommission = includeInvoiceCommission
      ? (invoiceCommissionMode === 'percent' && !isNaN(invoiceCommissionPercentInput)
          ? priceRub * (invoiceCommissionPercentInput / 100)
          : (invoiceCommissionMode === 'amount' && !isNaN(invoiceCommissionOverride)
              ? invoiceCommissionOverride
              : priceRub * INVOICE_COMMISSION_RATE))
      : 0;
    const customsFee = customsFeeRub(dutyBaseRub);

    labelEl.textContent = (preview2027 ? '[Предпросмотр ставок 2027] ' : '') + (usePrice ? 'Стоимость авто + пошлина + НДС + утильсбор + доставка + комиссии (грузовой N1, см. расшифровку)' : 'Пошлина + НДС + утильсбор + доставка + комиссии, без стоимости авто (грузовой N1, см. расшифровку)');
    const CURRENCY_SYMBOL = { USD: '$', EUR: '€', CNY: '¥', KRW: '₩', RUB: '₽' };
    const lines = [];
    if (preview2027) lines.push('Внимание: утильсбор посчитан по ставкам 2027 года (предпросмотр) — не текущий официальный расчёт.');
    const priceLineN1 = priceLine(priceRub, priceInput, currency);
    if (usePrice && priceLineN1) lines.push(priceLineN1);
    if (!isNaN(customsValueOverride)) {
      lines.push(`Таможенная стоимость для расчёта пошлины/НДС/сбора: ${fmtRub(dutyBaseRub)}${overrideCurrencyNote('CustomsValue')} — указано вручную, отличается от стоимости авто`);
    }
    if (eaeuCustoms) {
      lines.push(`Пошлина и НДС — по режиму «Таможня ЕАЭС» (${!isNaN(eaeuCustomsOverride) ? 'сумма указана вручную' + overrideCurrencyNote('EaeuCustoms') : '24% от стоимости авто — цифра от пользователя, отдельно не сверялась по официальному источнику'}), заменяет обычный расчёт пошлины (${fuelType === 'diesel' ? '10%, дизель' : '15%, бензин'}) + НДС 22%: ${fmtRub(eaeuDutyRub)}`);
    } else {
      lines.push(`Пошлина (${fuelType === 'diesel' ? '10%, дизель' : '15%, бензин'} от таможенной стоимости — источник один, не сверено по второй площадке): ${fmtRub(d.duty)}`);
      lines.push(`НДС 22% (акциза для N1 нет): ${fmtRub(d.vat)}`);
    }
    lines.push(util !== null
      ? `Утильсбор (по массе, категория N1): ${fmtRub(util)}`
      : 'Утильсбор: не удалось рассчитать');
    lines.push(customsFee !== null ? `Таможенный сбор за операции: ${fmtRub(customsFee)}` : '');
    if (includeDelivery) {
      const deliveryOrig = deliveryInfo.currency === 'RUB'
        ? ''
        : ` (${CURRENCY_SYMBOL[deliveryInfo.currency]}${deliveryInfo.amount.toLocaleString('ru-RU')}, по курсу ЦБ РФ на ${CBR_RATES._date})`;
      lines.push(deliveryLine(delivery, deliveryOverride, deliveryOrig, overrideCurrencyNote('Delivery')));
    }
    if (includeExporterCommission && country === 'europe') {
      lines.push(exporterCommissionLine(exporterCommission, exporterCommissionOverride, overrideCurrencyNote('ExporterCommission')));
    }
    if (includeImporterCommission) {
      lines.push(importerCommissionLine(importerCommission, importerCommissionOverride, overrideCurrencyNote('ImporterCommission')));
    }
    if (includeBroker) {
      lines.push(brokerLine(broker, brokerOverride, overrideCurrencyNote('Broker')));
    }
    if (includeInvoiceCommission) {
      lines.push(invoiceCommissionLine(invoiceCommission, invoiceCommissionMode, invoiceCommissionPercentInput, invoiceCommissionOverride, overrideCurrencyNote('InvoiceCommission')));
    }
    breakdownEl.innerHTML = lines.filter(Boolean).join('<br>');

    if (util !== null) {
      resultEl.textContent = `от ${fmtRub(priceForTotal + dutyOrEaeuTotal + util + (customsFee || 0) + delivery + broker + exporterCommission + importerCommission + invoiceCommission)}`;
    } else {
      const known = priceForTotal + dutyOrEaeuTotal + (customsFee || 0) + delivery + broker + exporterCommission + importerCommission + invoiceCommission;
      resultEl.textContent = `от ${fmtRub(known)} + то, что считается индивидуально`;
    }
    window.calcOfferText = buildCalcOfferText('n1', lines, resultEl.textContent);
    window.calcOfferShortText = buildCalcOfferShortText('n1', resultEl.textContent);
    return;
  }

  const needsVolume = engineType !== 'electric'; // у электромобиля нет см³
  if (!powerInput || (needsVolume && !cm3)) {
    labelEl.textContent = 'Заполните параметры выше';
    resultEl.textContent = '—';
    breakdownEl.innerHTML = '';
    window.calcOfferText = null;
    window.calcOfferShortText = null;
    return;
  }

  // T-122: у физлица (упрощённый порядок) цена авто нужна для пошлины
  // только "до 3 лет" — дальше идёт фиксированная ставка €/см³, стоимость
  // не участвует, а акциза/НДС у физлица вообще нет. У юрлица цена нужна
  // ВСЕГДА, даже "старше 7 лет" (где сама пошлина — чистая ставка €/см³ и
  // формально цену не использует) — потому что НДС (dutyLegalIceRub)
  // считается от суммы (стоимость + пошлина + акциз), и без цены НДС
  // получится заниженным на всю стоимость авто. Раньше здесь было
  // "age !== 'gt7'" — баг, поймал сам на тестовом расчёте перед деплоем.
  // T-136: проверки ниже теперь смотрят на dutyBaseRub (цена авто ИЛИ
  // таможенная стоимость, если она указана вручную), а не жёстко на
  // priceRub — если пользователь не знает/не хочет вводить цену авто, но
  // знает таможенную стоимость, пошлина всё равно посчитается.
  const iceNeedsPrice = needsVolume && (isLegal ? true : age === 'lt3');
  if (iceNeedsPrice && !dutyBaseRub) {
    labelEl.textContent = isLegal
      ? 'Для юрлица укажите стоимость авто (или таможенную стоимость) — нужна для акциза и НДС даже при пошлине по фиксированной ставке'
      : 'Для авто младше 3 лет укажите стоимость авто или таможенную стоимость';
    resultEl.textContent = '—';
    breakdownEl.innerHTML = '';
    window.calcOfferText = null;
    window.calcOfferShortText = null;
    return;
  }
  // Комиссия экспортёра (см. EXPORTER_COMMISSION_RATE ниже) — % от РЕАЛЬНОЙ
  // цены сделки (не от таможенной оценки, это разные числа), без неё не
  // посчитать, даже если для пошлины цена в этом возрастном диапазоне не
  // нужна. Тут намеренно проверяем priceRub, а не dutyBaseRub.
  if (country === 'europe' && !priceRub) {
    labelEl.textContent = 'Для Европы укажите стоимость авто — нужна для комиссии экспортёра';
    resultEl.textContent = '—';
    breakdownEl.innerHTML = '';
    window.calcOfferText = null;
    window.calcOfferShortText = null;
    return;
  }
  // Для электро формула (пошлина+акциз+НДС) считается от таможенной базы
  // всегда, для обоих типов ввоза — в отличие от ДВС, где цена нужна не
  // всегда (см. iceNeedsPrice выше).
  if (engineType === 'electric' && !dutyBaseRub) {
    labelEl.textContent = 'Для электромобиля укажите стоимость авто (или таможенную стоимость) — нужна для расчёта пошлины';
    resultEl.textContent = '—';
    breakdownEl.innerHTML = '';
    window.calcOfferText = null;
    window.calcOfferShortText = null;
    return;
  }

  const hpForExcise = powerUnit === 'kw' ? kw * KW_TO_HP : powerInput;

  // Возраст для формулы пошлины физлица — только 3 категории (Решение
  // №107 не знает "5-7"/"старше 7", это чисто юрлицовское деление ЕТТ):
  // "5-7" и "старше 7" у физлица считаются как "старше 5" (dutyRatePerCm3
  // сам разруливает 3-5 vs остальное).
  const physicalAgeBucket = age === 'lt3' ? 'lt3' : (age === '3-5' ? '3-5' : 'gt5');
  // Возраст для юрлица — наоборот, "3-5" и "5-7" дают ОДНУ и ту же ставку
  // (см. DUTY_LEGAL_ICE['3-7'], сверено по drom.ru — для бензина эти два
  // официальных под-пункта 1.1.2/1.1.3 численно идентичны).
  const legalAgeBucket = age === 'lt3' ? 'lt3' : (age === 'gt7' ? 'gt7' : '3-7');

  let dutyTotal, dutyLine, extraLines = [];
  if (engineType === 'electric') {
    // Одна и та же формула для обоих типов ввоза (15% пошлина + акциз по
    // мощности + 22% НДС) — но эпистемический статус разный: для юрлица
    // это ПОДТВЕРЖДЁННАЯ официальная ставка (Решение СЕЭК №80 от
    // 14.09.2021, ТН ВЭД 8703 80 000, 15% для РФ), для физлица — по-прежнему
    // РЕКОНСТРУКЦИЯ (см. комментарий у electricDutyRub выше), т.к. прямой
    // нормы для личного пользования электро в Решении №107 нет.
    dutyTotal = electricDutyRub(dutyBaseRub, hpForExcise);
    dutyLine = isLegal
      ? `Пошлина 15% + акциз по мощности + НДС 22% (Решение СЕЭК №80 от 14.09.2021, ТН ВЭД 8703 80 000): ${fmtRub(dutyTotal)}`
      : `Пошлина + акциз + НДС (реконструкция для электро — 15% + акциз по мощности + 22% НДС, НЕ прямая норма закона для физлиц, сверьте у брокера): ${fmtRub(dutyTotal)}`;
  } else if (isLegal) {
    // Юрлицо, ДВС/гибрид — полный стандартный набор: пошлина ЕТТ + акциз +
    // НДС отдельными строками (см. dutyLegalIceRub выше).
    const d = dutyLegalIceRub(legalAgeBucket, dutyBaseRub, cm3, hpForExcise);
    dutyTotal = d.total;
    dutyLine = `Пошлина (ЕТТ ЕАЭС, ${legalAgeBucket === 'gt7' ? 'фикс. ставка €/см³' : '25% от стоимости или мин. €/см³, что больше'}): ${fmtRub(d.dutyRub)}`;
    extraLines = [
      `Акциз по мощности (НК РФ ст.193): ${fmtRub(d.excise)}`,
      `НДС 22% (от стоимости + пошлины + акциза): ${fmtRub(d.vat)}`,
    ];
  } else {
    // Физлицо, ДВС/гибрид — как раньше, без отдельного акциза/НДС
    // (упрощённый порядок для личного пользования их не выделяет).
    dutyTotal = age === 'lt3'
      ? dutyEurUnder3(dutyBaseRub / EUR_RATE, cm3) * EUR_RATE
      : dutyRatePerCm3(physicalAgeBucket, cm3) * cm3 * EUR_RATE;
    dutyLine = `Пошлина: ${fmtRub(dutyTotal)}`;
  }

  // T-142: режим "Таможня ЕАЭС" заменяет весь блок выше (пошлина, а для
  // юрлица/электро — вместе с акцизом и НДС, см. extraLines) на плоские
  // 24% от стоимости авто / готовую сумму, если она указана вручную.
  if (eaeuCustoms) {
    dutyTotal = !isNaN(eaeuCustomsOverride) ? eaeuCustomsOverride : priceRub * 0.24;
    const includesExtra = engineType === 'electric' || isLegal;
    dutyLine = `Пошлина${includesExtra ? ' (включая акциз и НДС)' : ''} — по режиму «Таможня ЕАЭС» (${!isNaN(eaeuCustomsOverride) ? 'сумма указана вручную' + overrideCurrencyNote('EaeuCustoms') : '24% от стоимости авто — цифра от пользователя, отдельно не сверялась по официальному источнику'}), заменяет обычный расчёт: ${fmtRub(dutyTotal)}`;
    extraLines = [];
  }

  // T-154 (03.09.2026, поправка пользователя: "если включен тумблер ЕАЭС,
  // коммерческий утиль считается всегда, даже если лс меньше 160 у двс и
  // меньше 80 лс у электричек") — режим «Таможня ЕАЭС» уже подменяет
  // пошлину на плоскую коммерческую ставку (T-142); утильсбор должен
  // считаться по той же логике — ВСЕГДА по коммерческой таблице
  // (UTIL_ICE_LEGAL/UTIL_EV_LEGAL), даже если реально выбрано "Физлицо" и
  // мощность укладывается в персональные пороги (≤160 л.с. ДВС, ≤80 л.с.
  // электро/гибрид), где обычно применяется более дешёвая личная таблица.
  // Достаточно передать в utilFeeRub() 'legal' вместо importerType —
  // функция сама выбирает UTIL_*_LEGAL по этому аргументу (см. выше).
  const util = utilFeeRub(age, engineType, cm3 || 0, kw, eaeuCustoms ? 'legal' : importerType, utilYear);
  const deliveryInfo = DELIVERY_FROM[country];
  const delivery = includeDelivery
    ? (!isNaN(deliveryOverride) ? deliveryOverride : toRub(deliveryInfo.amount, deliveryInfo.currency))
    : 0;
  const broker = includeBroker
    ? (!isNaN(brokerOverride) ? brokerOverride : BROKER_SERVICES_RUB)
    : 0;
  const exporterCommission = includeExporterCommission && country === 'europe'
    ? (!isNaN(exporterCommissionOverride) ? exporterCommissionOverride : priceRub * EXPORTER_COMMISSION_RATE)
    : 0;
  const importerCommission = includeImporterCommission
    ? (!isNaN(importerCommissionOverride) ? importerCommissionOverride : IMPORTER_COMMISSION_RUB)
    : 0;
  const invoiceCommission = includeInvoiceCommission
    ? (invoiceCommissionMode === 'percent' && !isNaN(invoiceCommissionPercentInput)
        ? priceRub * (invoiceCommissionPercentInput / 100)
        : (invoiceCommissionMode === 'amount' && !isNaN(invoiceCommissionOverride)
            ? invoiceCommissionOverride
            : priceRub * INVOICE_COMMISSION_RATE))
    : 0;
  const customsFee = customsFeeRub(dutyBaseRub); // T-123, null если таможенная база не указана

  labelEl.textContent = (preview2027 ? '[Предпросмотр ставок 2027] ' : '') + (usePrice ? 'Стоимость авто + пошлина + утильсбор + доставка + комиссии + услуги брокера (см. расшифровку)' : 'Пошлина + утильсбор + доставка + комиссии + услуги брокера, без стоимости авто (см. расшифровку)');

  const CURRENCY_SYMBOL = { USD: '$', EUR: '€', CNY: '¥', KRW: '₩', RUB: '₽' };

  const lines = [];
  if (preview2027) lines.push('Внимание: утильсбор посчитан по ставкам 2027 года (предпросмотр) — не текущий официальный расчёт.');
  const priceLineM1 = priceLine(priceRub, priceInput, currency);
  if (usePrice && priceLineM1) lines.push(priceLineM1);
  if (!isNaN(customsValueOverride)) {
    lines.push(`Таможенная стоимость для расчёта пошлины/акциза/НДС/сбора: ${fmtRub(dutyBaseRub)}${overrideCurrencyNote('CustomsValue')} — указано вручную, отличается от стоимости авто`);
  }
  lines.push(dutyLine, ...extraLines);
  lines.push(util !== null
    ? `Утильсбор${eaeuCustoms ? ' (по коммерческой таблице — режим «Таможня ЕАЭС» считает утильсбор всегда по ней, независимо от типа ввоза и мощности)' : ''}: ${fmtRub(util)}`
    : 'Утильсбор: не удалось рассчитать для этих параметров — проверьте ввод или уточняйте у компании из каталога');
  lines.push(customsFee !== null
    ? `Таможенный сбор за операции: ${fmtRub(customsFee)}`
    : 'Таможенный сбор за операции: укажите стоимость авто, чтобы посчитать (зависит от диапазона таможенной стоимости)');
  if (includeDelivery) {
    const deliveryOrig = deliveryInfo.currency === 'RUB'
      ? ''
      : ` (${CURRENCY_SYMBOL[deliveryInfo.currency]}${deliveryInfo.amount.toLocaleString('ru-RU')}, по курсу ЦБ РФ на ${CBR_RATES._date})`;
    lines.push(deliveryLine(delivery, deliveryOverride, deliveryOrig, overrideCurrencyNote('Delivery')));
  }
  if (includeExporterCommission && country === 'europe') {
    lines.push(exporterCommissionLine(exporterCommission, exporterCommissionOverride, overrideCurrencyNote('ExporterCommission')));
  }
  if (includeImporterCommission) {
    lines.push(importerCommissionLine(importerCommission, importerCommissionOverride, overrideCurrencyNote('ImporterCommission')));
  }
  if (includeBroker) {
    lines.push(brokerLine(broker, brokerOverride, overrideCurrencyNote('Broker')));
  }
  if (includeInvoiceCommission) {
    lines.push(invoiceCommissionLine(invoiceCommission, invoiceCommissionMode, invoiceCommissionPercentInput, invoiceCommissionOverride, overrideCurrencyNote('InvoiceCommission')));
  }
  breakdownEl.innerHTML = lines.join('<br>');

  if (dutyTotal !== null && util !== null) {
    resultEl.textContent = `от ${fmtRub(priceForTotal + dutyTotal + util + (customsFee || 0) + delivery + broker + exporterCommission + importerCommission + invoiceCommission)}`;
  } else {
    const known = priceForTotal + (dutyTotal || 0) + (util || 0) + (customsFee || 0) + delivery + broker + exporterCommission + importerCommission + invoiceCommission;
    resultEl.textContent = `от ${fmtRub(known)} + то, что считается индивидуально`;
  }
  window.calcOfferText = buildCalcOfferText('m1', lines, resultEl.textContent);
  window.calcOfferShortText = buildCalcOfferShortText('m1', resultEl.textContent);
}

// T-143 (03.09.2026, по запросу пользователя: "давай сделаем отправку в
// месенджер результат расчета", уточнение "как коммерческое предложение")
// — оформляет последний посчитанный результат как текстовое "коммерческое
// предложение" (параметры + построчная расшифровка + итог + ссылка на
// сайт) и кладёт в window.calcOfferText — используется shareCalcResult()
// ниже. Пересчитывается заново в конце КАЖДОГО calcCustoms() (обе ветки,
// M1/N1) — всегда отражает то, что видно в калькуляторе именно сейчас.
// Никуда на сервер не уходит — только формирует текст для диалога
// "поделиться" в Telegram/WhatsApp, получателя выбирает сам пользователь.
function calcOptionText(id) {
  const el = document.getElementById(id);
  if (!el || !el.selectedOptions || !el.selectedOptions[0]) return '';
  return el.selectedOptions[0].textContent.trim();
}

function buildCalcOfferText(vehicleCategory, lines, resultText) {
  const parts = [];
  parts.push('📋 Расчёт импорта — My Avto Agregator');
  parts.push('Коммерческое предложение (myavto-agregator.ru)');
  parts.push('Дата расчёта: ' + new Date().toLocaleDateString('ru-RU'));
  parts.push('');
  parts.push('Параметры:');
  parts.push('• Тип ввоза: ' + calcOptionText('calcImporterType'));
  parts.push('• Направление: ' + calcOptionText('calcCountry'));
  parts.push('• Категория ТС: ' + calcOptionText('calcVehicleCategory'));
  parts.push('• Возраст авто: ' + calcOptionText('calcAge'));
  if (vehicleCategory === 'n1') {
    parts.push('• Топливо: ' + calcOptionText('calcTruckFuel'));
    parts.push('• Максимальная масса: ' + calcOptionText('calcTruckMass'));
  } else {
    const cm3Val = document.getElementById('calcVolume').value;
    if (cm3Val) parts.push('• Объём двигателя: ' + cm3Val + ' см³');
    parts.push('• Тип двигателя: ' + calcOptionText('calcEngineType'));
    const powerVal = document.getElementById('calcPower').value;
    if (powerVal) parts.push('• Мощность: ' + powerVal + ' ' + calcOptionText('calcPowerUnit'));
  }
  const priceVal = document.getElementById('calcValue').value;
  if (priceVal) parts.push('• Стоимость авто: ' + Number(priceVal).toLocaleString('ru-RU') + ' ' + calcOptionText('calcCurrency'));
  parts.push('');
  parts.push('Расчёт:');
  lines.filter(Boolean).forEach(l => parts.push('• ' + l));
  parts.push('');
  parts.push('Итого: ' + resultText);
  parts.push('');
  parts.push('⚠️ Ориентировочный расчёт для справки, не официальная консультация — перед сделкой сверяйте у брокера или компании из каталога.');
  parts.push('');
  parts.push('Полный калькулятор и каталог проверенных компаний: https://myavto-agregator.ru/#calc');
  return parts.join('\n');
}

// T-146 (03.09.2026, по запросу пользователя после жалобы: "при отправке
// в тг ошибка вышла, вацап отправил" — подтвердил и воспроизвёл сам:
// полный текст КП (~980 символов, кириллица) при percent-encoding
// раздувается почти в 5 раз (~4600 символов) — t.me/share/url на такой
// длине URL стабильно падает 400 Bad Request (вживую проверено на
// реальном сайте через браузер); wa.me/?text= с тем же полным текстом
// отработал у пользователя без ошибок — значит короткий текст нужен
// ИМЕННО для Telegram, WhatsApp можно оставить полным. Точного
// официального лимита у t.me/share/url нет (это не документированный
// Telegram API, а служебная ссылка) — судя по сообществу, длинный текст
// в принципе рискован для неё, безопасный запас — держать сырой текст на
// порядок короче, чем у нас получилось. Короткая версия — заголовок +
// ключевые параметры в одну строку + итог + ссылка на калькулятор
// (полная разбивка доступна по ссылке на сайте, не дублируется в
// сообщении Telegram).
function buildCalcOfferShortText(vehicleCategory, resultText) {
  const parts = [];
  parts.push('📋 Расчёт импорта — My Avto Agregator');
  const bits = [calcOptionText('calcImporterType'), calcOptionText('calcCountry'), calcOptionText('calcVehicleCategory')].filter(Boolean);
  if (bits.length) parts.push(bits.join(', '));
  parts.push('Итого: ' + resultText);
  parts.push('Полный расчёт: https://myavto-agregator.ru/#calc');
  return parts.join('\n');
}

function shareCalcResult(channel) {
  if (!window.calcOfferText) {
    alert('Сначала заполните параметры расчёта выше');
    return;
  }
  if (channel === 'whatsapp') {
    const text = encodeURIComponent(window.calcOfferText);
    window.open(`https://wa.me/?text=${text}`, '_blank');
  } else {
    // T-146: короткий текст, не полное КП — см. комментарий выше.
    const text = encodeURIComponent(window.calcOfferShortText || window.calcOfferText);
    window.open(`https://t.me/share/url?url=${encodeURIComponent('https://myavto-agregator.ru/#calc')}&text=${text}`, '_blank');
  }
}

// T-144 (03.09.2026, по запросу пользователя: "по умолчанию в калькуляторе
// направление европа стоит, валюта во всех окнах соответственно евро, при
// выборе направления Грузия, Киргизия, США валюта автоматически доллары,
// при выборе кореи валюта воны, при выборе китая валюта юани") — меняет
// валюту во ВСЕХ 6 окнах выбора валюты калькулятора разом при смене
// направления (страны вывоза). Вызывается из onchange у #calcCountry, ДО
// calcCustoms() — сама по себе ничего не считает. Только устанавливает
// .value и вызывает соответствующий toggle-обработчик (чтобы строка "свой
// курс" для €/$ и видимость override-блока обновились сразу, как при
// ручном выборе валюты пользователем) — дальше calcCustoms() уже досчитает
// с новыми валютами. Пользователь может после этого вручную поменять
// валюту в любом отдельном окне — функция срабатывает только на смену
// направления, не перезаписывает ручной выбор при каждом пересчёте.
// Япония не упомянута пользователем в этом запросе — валюту не трогаем
// (среди валют калькулятора вообще нет иены, только ₽/$/€/¥ юань/₩ вона).
const COUNTRY_CURRENCY = {
  europe: 'EUR',
  georgia: 'USD',
  kyrgyzstan: 'USD',
  usa: 'USD',
  korea: 'KRW',
  china: 'CNY',
};

// T-148 (03.09.2026, по запросу пользователя: "учитывать комиссию
// импортера и учитывать услуги брокера всегда по умолчанию в рублях,
// независимо от направления") — эти два поля исключены из
// автопереключения валюты по направлению (в отличие от остальных 4).
// Комиссия импортёра и услуги брокера — фиксированные ориентировочные
// суммы (не % от сделки, IMPORTER_COMMISSION_RUB/BROKER_SERVICES_RUB в
// app.js), не привязаны к валюте рынка продавца конкретной страны — в
// отличие от доставки/комиссии экспортёра/таможенной стоимости/Таможни
// ЕАЭС, которые логически связаны со страной вывоза. Пользователь может
// вручную поставить другую валюту в любой момент — просто автоподстановка
// по стране их больше не трогает.
const CURRENCY_SYNC_PREFIXES = ['CustomsValue', 'EaeuCustoms', 'Delivery', 'ExporterCommission', 'InvoiceCommission'];

function syncCurrencyToCountry() {
  const country = document.getElementById('calcCountry').value;
  const currency = COUNTRY_CURRENCY[country];
  if (!currency) return; // Япония — валюту не трогаем, см. комментарий выше
  const priceCurrencyEl = document.getElementById('calcCurrency');
  if (priceCurrencyEl) { priceCurrencyEl.value = currency; togglePriceRateRow(); }
  CURRENCY_SYNC_PREFIXES.forEach(prefix => {
    const el = document.getElementById(`calc${prefix}OverrideCurrency`);
    if (el) { el.value = currency; toggleOverrideRateRow(prefix); }
  });
}

// Разметка по умолчанию грузится с направлением "Европа" и валютой €
// везде (T-144) — но строки "свой курс" у полей €/$ в HTML жёстко скрыты
// (`style="display:none"`), потому что раньше валютой по умолчанию везде
// был ₽ и скрывать было верно. Синхронизируем видимость сразу при загрузке
// страницы, а не только по onchange — иначе строки "свой курс" остались
// бы скрытыми до первого ручного переключения валюты пользователем.
togglePriceRateRow();
['CustomsValue', 'EaeuCustoms', 'Delivery', 'ExporterCommission', 'ImporterCommission', 'Broker', 'InvoiceCommission'].forEach(toggleOverrideRateRow);

function toggleFaq(el) {
  el.classList.toggle('open');
}

// T-124: переключение между полями M1 (объём/тип двигателя/мощность) и
// N1 (тип топлива/масса) — показываем только те, что реально участвуют
// в формуле выбранной категории. Поле стоимости авто (calcValueRow) —
// общее для обеих категорий, всегда видимое (пробовали прятать под
// чекбокс "для экономии места" 02.09.2026, пользователь тут же попросил
// вернуть постоянную видимость — см. TASKS.md T-125).
function toggleVehicleCategory() {
  const isTruck = document.getElementById('calcVehicleCategory').value === 'n1';
  document.getElementById('calcM1Fields').style.display = isTruck ? 'none' : '';
  document.getElementById('calcN1Fields').style.display = isTruck ? '' : 'none';
  calcCustoms();
}

const COMPANIES = [{"id": 1, "name": "MY Avto", "rating": 4.9, "reviews": 1240, "years": 11, "delivered": "1000+", "description": "Подбор, параллельный импорт, таможня, доставка и сертификация из Европы, Китая, Японии, Кореи, США, Канады, ОАЭ и Грузии", "directions": ["Европа", "Китай", "Япония", "Корея", "США", "Канада", "ОАЭ", "Грузия"], "tags": ["Подбор", "Параллельный импорт", "Таможня", "Доставка", "Сертификация"], "telegram": "MY_Avto5", "phone": "8 (938) 409-67-08", "site": "https://myavto-agregator.ru/myavto.html", "manager": "Лесников Максим Николаевич", "region": "Краснодарский край, вся Россия", "featured": true, "avatar": "https://myavto-agregator.ru/logo.jpg", "color": "av-green", "yandex": "https://yandex.ru/profile/-/CTvFvXPa", "google": "", "gis2": "", "instagram": "https://www.instagram.com/my_avto5", "vk": "https://vk.com/my_avto5", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/join", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79384096708", "tgcontact": "LesnikovM", "onboarded": false, "link": "https://myavto-agregator.ru/myavto.html", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Краснодар"}, {"id": 94, "name": "ElectroCar", "rating": 4.5, "reviews": 0, "years": 7, "delivered": "-", "description": "Electro-car.by (ООО «ЯАР Групп») — продажа и доставка электромобилей \"под ключ\" из Китая: подбор, проверка, выкуп, доставка, таможня, предпродажная подготовка. Работают без посредников — собственный о", "directions": ["Китай"], "tags": ["Под ключ", "Без посредников", "В наличии"], "telegram": "electrocarby", "phone": "+375 (29) 649-99-43", "site": "https://electro-car.by/", "manager": "-", "region": "Беларусь", "featured": true, "avatar": "https://electro-car.by/wp-content/uploads/2024/10/fav.png", "color": "av-gray", "yandex": "https://yandex.by/maps/-/CLfP4JNl", "google": "", "gis2": "", "instagram": "https://www.instagram.com/electro_car.by/", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/channel/UCYUPAOjZLRq_f2LS0VOYWVQ", "rutube": "", "whatsapp": "", "tgcontact": "YanSharapov", "onboarded": false, "link": "https://electro-car.by/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 3, "name": "ТамСямAUTO", "rating": 4.7, "reviews": 320, "years": 5, "delivered": "1500+", "description": "Автомобили на заказ из Армении, Грузии, США, Китая. Сток выкупленных авто из Китая без покраса. Детейлинг", "directions": ["Армения", "Грузия", "США", "Китай", "Европа"], "tags": ["Комиссионная продажа", "Детейлинг", "Сток из Китая", "Москва"], "telegram": "TamSyam26", "phone": "8 (928) 819-80-07", "site": "https://tamsyamauto.ru", "manager": "Алексей", "region": "Москва, вся Россия", "featured": false, "avatar": "https://tamsyamauto.ru/assets/logo-CJuDQE1X.png", "color": "av-gold", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/tamsyam26", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79288198007", "tgcontact": "TamSyamAUTO", "onboarded": false, "link": "https://tamsyamauto.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Москва"}, {"id": 4, "name": "Primorye China Export", "rating": 4.6, "reviews": 180, "years": 3, "delivered": "800+", "description": "Сток выкупленных авто из Китая. Ухань, Суйфэньхэ, Чанчунь. Без покраса, подготовленные к продаже", "directions": ["Китай"], "tags": ["Сток авто", "Ухань", "Суйфэньхэ", "Без покраса"], "telegram": "bezpokrasa", "phone": "8 (995) 866-40-82", "site": "", "manager": "", "region": "Приморский край", "featured": false, "avatar": "https://cdn4.telesco.pe/file/SwYRbGyP0wkgq4K7s8j__4QbM9HKSL5obC5mRDzwx_ww3PLLIdmBYiQSkaezGdwb-32wXqyR1V-02mWYMrcybnAR6hM5u9SNAl991KyEKBkihxapZhbFhP-fK837If0bxXxRGq-hi6KJBWQ3GnEmhecpz9wiWawUGLcuvag9VDvFQsqfWr9jjku51Z9KrMUleB_ZgeGiHgGz5bawogqqxMCrJVVbh26D80NeQ7Hd7kxFCSHHQ4ZEG5SloFC-bXrnuoVwdFKAv1nU8V-uE7vcdMZL164ZCA8hRN0hWSVziOvSHXu1JnQF9TRMfQmB1pPcxEckzn9nNJ2hQGthGThkvg.jpg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "PrimoryeChinaExport", "onboarded": false, "link": "https://t.me/bezpokrasa", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 5, "name": "Winner Auto Club", "rating": 4.7, "reviews": 450, "years": 5, "delivered": "2000+", "description": "Новые и б/у авто из Европы, США, Канады, Китая, Кореи, ОАЭ. Сток авто, оптовые предложения. Экспорт, консигнация, логистика", "directions": ["Европа", "США", "Канада", "Китай", "Корея", "ОАЭ", "Грузия"], "tags": ["Сток авто", "Экспорт", "Логистика", "Wholesale"], "telegram": "Winner_Auto_Club", "phone": "#ERROR!", "site": "", "manager": "-", "region": "Грузия, весь мир", "featured": false, "avatar": "https://cdn4.telesco.pe/file/SjV99vUCxhaTynOVrasI6khWvUes36Kn9hbJ7fsU0tBheYbtQzbUN3LGx9fsbcrEBeukLQL_0AVc8EK78h8sJxb7hVU-cHI8tNF2d4n9aH3d2ot7lxccninwVhWHO7g2wcoP3WhSXGlJ0VXz4IWJ2rfyMQOPvxwxlJO_IFxiYRoRAwengthykYdnfMm-LpWxhKhkSygx4OgmI4_Ayw1dAcgQ-7aADKPBC8a4mmjq13tCKTdYuekIewt5p6iav1_JDOz-_sa7nxAWGnkUlhT4Tpt9U1tUAPpq7iSZLePFXKgZTkUsQ0EO-x7ejcZVpB166YTeLypUFZpxUA4X0sOYhQ.jpg", "color": "av-gold", "yandex": "https://yandex.com/maps/org/winner_auto_club/34609315219/", "google": "https://www.google.com/maps/place/Winner+Auto+Club/@41.5663656,44.9499706,1585m/data=!3m2!1e3!4b1!4m6!3m5!1s0x4044070029c45a89:0xd09e51429b9bd97a!8m2!3d41.5663656!4d44.9525509", "gis2": "", "instagram": "https://www.instagram.com/winner_auto_club/", "vk": "https://vk.ru/winnerautoclub", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "Art_WAC", "onboarded": false, "link": "https://t.me/Winner_Auto_Club", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 6, "name": "Artalex Group", "rating": 4.8, "reviews": 380, "years": 6, "delivered": "1800+", "description": "Автомобили класса люкс из Европы. Поиск и доставка новых авто от официальных дилеров по цене Netto. Бот для проверки VIN", "directions": ["Европа"], "tags": ["Люкс авто", "Официальные дилеры", "Цена Netto", "VIN проверка"], "telegram": "artalexgroup", "phone": "48793576146", "site": "https://artalexgroup.com", "manager": "-", "region": "Польша, вся Европа", "featured": false, "avatar": "https://artalexgroup.com/images/Logo.png", "color": "av-blue", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/artalex_group_spolka", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/48794574013", "tgcontact": "mut1_dobr0", "onboarded": false, "link": "https://artalexgroup.com", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 7, "name": "Worldcar", "rating": 4.6, "reviews": 2800, "years": 20, "delivered": "50000+", "description": "Авто из Японии, Кореи, США, Китая без посредников. 20 лет на рынке. Прямые торги с офиса во Владивостоке", "directions": ["Япония", "Корея", "США", "Китай"], "tags": ["Без посредников", "20 лет", "Аукционы", "Владивосток"], "telegram": "worldcar_manager", "phone": "8-800-333-62-32", "site": "https://worldcar.ru", "manager": "-", "region": "Владивосток, вся Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=worldcar.ru&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/web-maps/-/CTrWeGyM", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/3518965489895124", "instagram": "https://www.instagram.com/the.worldcar/", "vk": "https://vk.com/video_ext.php", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/id2536314475_bot", "youtube": "https://www.youtube.com/channel/UCvapg3-rZzjFLm7PMeMv2NQ", "rutube": "", "whatsapp": "https://api.whatsapp.com/send?phone=79510108020", "tgcontact": "worldcar_manager", "onboarded": false, "link": "https://worldcar.ru", "egrulVerified": true, "egrulYear": "2018", "reviewsList": [], "city": "Владивосток"}, {"id": 8, "name": "Westmotors", "rating": 4.7, "reviews": 3100, "years": 12, "delivered": "15000+", "description": "Подбор и доставка из США, Европы, Китая, Кореи, Канады, ОАЭ. Офисы в Москве, СПб, Краснодаре, Минске, Алматы, Варшаве", "directions": ["США", "Европа", "Китай", "Корея", "Канада", "ОАЭ"], "tags": ["12 лет", "Офисы в 6 странах", "Электромобили", "Под ключ"], "telegram": "westmotorsru", "phone": "-", "site": "https://westmotors.ru", "manager": "-", "region": "Москва, СНГ", "featured": false, "avatar": "https://westmotors.ru/images/logo.svg", "color": "av-gold", "yandex": "https://yandex.ru/maps/org/westmotors/80641093245/reviews/", "google": "", "gis2": "https://2gis.ru/spb/firm/70000001054106791/tab/reviews?m=30.366706,59.87758/15", "instagram": "https://www.instagram.com/westmotors.by", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "OFFICE_WESTMOTORS", "onboarded": false, "link": "https://westmotors.ru", "egrulVerified": true, "egrulYear": "2020", "reviewsList": [], "city": "Москва"}, {"id": 9, "name": "DSS Group", "rating": 5.0, "reviews": 2100, "years": 7, "delivered": "10000+", "description": "Импорт из Кореи, Китая, Японии, США, ОАЭ и Европы. 39 офисов по России. YouTube канал 770К подписчиков", "directions": ["Корея", "Китай", "Япония", "США", "ОАЭ", "Европа"], "tags": ["39 офисов", "YouTube 770К", "Под ключ", "7 лет"], "telegram": "dss_export", "phone": "8(931)255-45-72", "site": "https://dss-g.com", "manager": "-", "region": "39 офисов, вся Россия", "featured": false, "avatar": "https://dss-g.com/wp-content/uploads/2024/11/cropped-favicon-270x270.png", "color": "av-blue", "yandex": "https://yandex.com/maps/org/dss_group_import/178115502100/", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001055682660/tab/reviews", "instagram": "https://www.instagram.com/ds.sgroup/", "vk": "https://vk.com/daniil_podbor_avto", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/@daniildss", "rutube": "", "whatsapp": "https://wa.me/79113095699", "tgcontact": "", "onboarded": false, "link": "https://dss-g.com", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 10, "name": "LikeAvto", "rating": 4.6, "reviews": 890, "years": 6, "delivered": "4000+", "description": "Импорт авто с выгодой до 2 000 000 руб за 15-45 дней. Бесплатный расчёт. Офисы в Москве, Чите, Севастополе", "directions": ["Китай", "Корея", "Япония"], "tags": ["До 2 млн выгоды", "15-45 дней", "3 офиса", "Бесплатный расчёт"], "telegram": "likeatg", "phone": "8 (800) 201-87-87", "site": "http://likeavto.ru", "manager": "-", "region": "Москва, Чита, Севастополь", "featured": false, "avatar": "https://static.tildacdn.com/tild3036-6332-4461-b065-656266313966/android-chrome-512x5.png", "color": "av-green", "yandex": "", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001093912026", "instagram": "https://www.instagram.com/likeavto_import/", "vk": "https://vk.com/likeavto_sales", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@likeavto_import", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "http://likeavto.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Москва"}, {"id": 11, "name": "Veles Auto", "rating": 4.5, "reviews": 120, "years": 4, "delivered": "600+", "description": "Покупка автомобилей под заказ из Японии, Кореи и Китая. Честная и прозрачная работа", "directions": ["Япония", "Корея", "Китай"], "tags": ["Под заказ", "Дальний Восток", "Прозрачные цены"], "telegram": "VelesAutoDV_salecar", "phone": "8 (924) 007-80-51", "site": "http://veles-auto-dv.ru", "manager": "-", "region": "Дальний Восток", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=veles-auto-dv.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001061546011?m=132.023137,43.121018/12", "instagram": "https://www.instagram.com/veles_auto_dv/", "vk": "https://vk.com/veles.auto", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/veles_auto", "youtube": "https://www.youtube.com/channel/UChyQ2KL_CKnhDGA10yao7fg", "rutube": "", "whatsapp": "https://wa.me/79240078051", "tgcontact": "", "onboarded": false, "link": "http://veles-auto-dv.ru", "egrulVerified": true, "egrulYear": "1998", "reviewsList": [], "city": null}, {"id": 12, "name": "Восток Транс Импорт", "rating": 4.7, "reviews": 890, "years": 6, "delivered": "3500+", "description": "Осмотры и подбор корейских автомобилей. Специализация на Корее, Японии и Китае. Работает 24 часа", "directions": ["Корея", "Япония", "Китай"], "tags": ["Осмотры авто", "Подбор", "Круглосуточно"], "telegram": "koreacarsme", "phone": "8 (800) 200-69-65", "site": "https://vtransim.ru/", "manager": "-", "region": "Хабаровск, вся Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=koreacars.me&sz=128", "color": "av-blue", "yandex": "https://yandex.ru/maps/org/vostok_trans_import/147567822699/reviews/", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/3518965489960411/tab/reviews", "instagram": "https://instagram.com/koreacars.me", "vk": "https://vk.com/vtransimm", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/koreacarsme", "youtube": "https://www.youtube.com/@vtransim-car", "rutube": "https://rutube.ru/channel/54431153", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://vtransim.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Хабаровск"}, {"id": 13, "name": "Asia Express Auto", "rating": 4.7, "reviews": 1200, "years": 7, "delivered": "5500+", "description": "Любое авто под ключ из Китая, Японии, Кореи. Офисы в 13 городах России включая Краснодар", "directions": ["Китай", "Япония", "Корея"], "tags": ["Под ключ", "13 офисов", "Краснодар"], "telegram": "asia_express_auto", "phone": "-", "site": "", "manager": "-", "region": "Москва, СПб, Краснодар и др.", "featured": false, "avatar": "https://cdn4.telesco.pe/file/S1T4sSYqpGF2Po0uLeO3T0qj3nzfOBHf3jYuPsrki8RzHyz85yi8poZ6bh-qGYVid573o6tnS4nnFB7nxya3L4bTAfSq-h4bdvUsH0c3KfZ8mRA7SGAvnah9jgiUYVDYYqqURL73HB41ByVPAdcW88nJMN81QasTKOuwiYgVzOZd4e6udYkZRYSn3h4UbojCR_HqMq0xJq6zSGRomTsG5fUaS8C50PCHLDwwfCiJACBVQ1oTBnfN5LP3KUNs1GNdCSac9q888jttik10Qjh9b7nwTYs4op6UbmU7ifwOcyzGDHvClx49NQ7YwDt8LrF45vJm06W_S2Xbsjl8FLoOGA.jpg", "color": "av-green", "yandex": "https://yandex.com/maps/org/aziya_ekspress_avto/192116603156/reviews/", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001103675208", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "http://asiaexpressauto.ru", "max": "", "youtube": "https://www.youtube.com/@AsiaExpressAuto", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/asia_express_auto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Москва"}, {"id": 14, "name": "Auto Desk", "rating": 4.6, "reviews": 2100, "years": 5, "delivered": "4000+", "description": "Авто из США, Грузии, Кореи и Китая. Экономия до 30%. 77 000+ подписчиков в Telegram", "directions": ["США", "Грузия", "Корея", "Китай"], "tags": ["Экономия до 30%", "77К подписчиков"], "telegram": "autodeskusa", "phone": "-", "site": "http://auto-desk.pro", "manager": "-", "region": "Вся Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=auto-desk.pro&sz=128", "color": "av-gold", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/id505025725717_1_bot", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79311071344", "tgcontact": "autodeskusabot", "onboarded": false, "link": "http://auto-desk.pro", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 15, "name": "Трансгрупп Авто", "rating": 4.7, "reviews": 650, "years": 6, "delivered": "2800+", "description": "Подбор, оформление и доставка авто из Китая, Кореи, США, Японии, Канады и ОАЭ. Гарантия надёжности сделки", "directions": ["Китай", "Корея", "США", "Япония", "Канада", "ОАЭ"], "tags": ["Гарантия сделки", "Под ключ", "Вся Россия"], "telegram": "transgroup_ru", "phone": "8(800)550-50-56", "site": "https://transgroup-d.ru", "manager": "-", "region": "Вся Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=transgroup-d.ru&sz=128", "color": "av-blue", "yandex": "https://yandex.ru/maps/org/kamaz_transgrupp/72881815765/", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001100798239", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://transgroup-d.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 16, "name": "AviAuto", "rating": 4.6, "reviews": 480, "years": 10, "delivered": "2200+", "description": "Доставка автомобилей под ключ из США. Опыт более 10 лет. Беларусь и СНГ", "directions": ["США", "Европа"], "tags": ["Под ключ", "10 лет", "Беларусь"], "telegram": "AviAutoBel", "phone": "375447393333", "site": "", "manager": "-", "region": "Беларусь, СНГ", "featured": false, "avatar": "https://cdn4.telesco.pe/file/SyqgROLDYnj9TMxUN_YiMsf2TBwnWv5FWaxieRCh88o7oU3gkClXFUa3wmoDlkGd-mMZjx-SMJZUkdbImwgZeDS-ybA1Qdx2v6BDNXt4AJcsP5RjFH2UPCHM4yM9RwsPdl79r1xQhKiXLaspc3sWyHYg1s3LjzK7ssMKGraK7CLGrXVJL5D6axjrGQ-m74Iw3hNU1SM1RcTjckOS4g88wj_rm2l27E8sNzLZV1Ybsy34KGz2eR70UJtZ4uGVaGwNalddtEcDDV8lnUQcQTFcpZkVCv3q245dvxgXlxTa4hVh-_mCjdJ_icJJ5AHMT9K2AREtcjEwjX-hZGe1seQqEw.jpg", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/aviauto_by/65650314320/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/aviauto", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@aviauto2184", "rutube": "", "whatsapp": "", "tgcontact": "aviauto", "onboarded": false, "link": "https://t.me/AviAutoBel", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 17, "name": "Япония Транзит", "rating": 4.7, "reviews": 980, "years": 8, "delivered": "4500+", "description": "Авто с аукционов Японии, Кореи и Китая под заказ. 17 этапов отслеживания в личном кабинете", "directions": ["Япония", "Корея", "Китай"], "tags": ["Личный кабинет", "17 этапов", "8 лет"], "telegram": "japantransit", "phone": "-", "site": "https://japantransit.ru", "manager": "-", "region": "Вся Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=japantransit.ru&sz=128", "color": "av-green", "yandex": "https://yandex.ru/maps/org/yaponiya_tranzit/159690028276/reviews/", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001030368578/tab/reviews", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/channel/UCUJFnKUdwXfyOiagYXEa2KA", "rutube": "", "whatsapp": "https://wa.me/79240068841", "tgcontact": "", "onboarded": false, "link": "https://japantransit.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 18, "name": "Тачкиру", "rating": 4.7, "reviews": 760, "years": 5, "delivered": "2500+", "description": "Прямые поставки авто из Японии, Кореи и Китая для частных лиц. Полный спектр услуг", "directions": ["Япония", "Корея", "Китай"], "tags": ["Прямые поставки", "Для частных лиц", "Под ключ"], "telegram": "", "phone": "-", "site": "https://тачкиру.рф", "manager": "-", "region": "Вся Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=тачкиру.рф&sz=128", "color": "av-gold", "yandex": "https://yandex.ru/maps/org/62672879146/reviews/", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001089204280/tab/reviews", "instagram": "https://www.instagram.com/tachkiru", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@tachkiru", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://тачкиру.рф", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 19, "name": "Premium EuroAuto Russia", "rating": 4.6, "reviews": 430, "years": 2, "delivered": "3200+", "description": "Пригон автомобилей из Европы под ключ. На рынке с 2024 года официально. Подбор, выкуп, доставка, трейд-ин. Сотни отзывов по РФ и РБ.", "directions": ["Европа"], "tags": ["С 2024 года", "Трейд-ин", "РБ и РФ"], "telegram": "AutoEuropeTOP", "phone": "-", "site": "", "manager": "-", "region": "Беларусь, Россия", "featured": false, "avatar": "АЕ", "color": "av-blue", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/+79047909341", "tgcontact": "Ksenya_auto", "onboarded": false, "link": "https://t.me/AutoEuropeTOP", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 20, "name": "AUTOCARLINE", "rating": 4.6, "reviews": 320, "years": 4, "delivered": "1200+", "description": "Подбор и доставка авто из Европы в Россию. Официальный договор на каждую сделку", "directions": ["Европа"], "tags": ["Официальный договор", "Гарантия", "Под ключ"], "telegram": "AvtoEurope_RF", "phone": "8 930 305 07 33", "site": "", "manager": "Валерий", "region": "Россия", "featured": false, "avatar": "https://cdn4.telesco.pe/file/smFDYjnU_NSBsXoyfKjSi3E1bgFZBr3bHcLja1uKvbcbu-MgYKHhQ8hZlL8JG7NvCG4_G1qdc7p_r-i6yyJ8tKVFbn-qyBvIKSqbPl_ZHinl9zT7s1wDRfbjjxXhkxTFLxgjentYFxVztq7EHbOf6ooLyz5tXNFuShez2Tb15Rq0o2n8BeDzRqtoGblMUDYA0ONtYXOs8NsS8-txhcqnWbf44Z6Ri_Qyk5yme41bqGruSBWE9A934EfR7zXyydcWvwcyQ5wHcHzABh_HSbix4w6XkwS0lRc3liSdRrjQoWEpUBK063gmkeJnc8Jpx0Dsxx_A6tphcqPURIItCDzDWQ.jpg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/AvtoEurope_RF", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 21, "name": "KorRusMotors", "rating": 4.6, "reviews": 280, "years": 3, "delivered": "1000+", "description": "Автомобили из Южной Кореи и Китая под ключ. Активный канал 4300+ подписчиков", "directions": ["Корея", "Китай"], "tags": ["Под ключ", "Активный канал"], "telegram": "KoRusMotors", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://cdn4.telesco.pe/file/XMb40sHx3IfUk4DwxrDGIXe71ZC5EAREbxO-6Chsjuz1Ta8A3NULC0pEbeJwh7YYYA1VaK0qg6GLscdQxKXcUU2EdQKvlB5bz8r1KHftu2PMlLEEx6SPmX6wpZ9vxn-8QFbZR_J4VZ2PFXht0yF7yzCNUy_r-stqQ9c3dDYyT4jPBQJVk7WrwHEK5gFE7JSE-nR74ZYRAP_8aChEKtYUrFHQEbkLADj5BMSNp6P2tisNdr5Z3acD0u5TykSHUyDM9591_36EwD-62xPverraidkV0wiGQ5KSTsl0XO2lxb9XPQXo7l_WRU29xbSYPmngbNONZqp4heHwh3H8QRILDA.jpg", "color": "av-blue", "yandex": "https://yandex.ru/maps/org/korrusmotors/190825602804/", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/KoRusMotors", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 22, "name": "АВТОЗАКАЗ.РУ", "rating": 4.3, "reviews": 5200, "years": 7, "delivered": "25000+", "description": "Авто из Японии, Кореи и Китая под заказ. Один из крупнейших каналов 481К+ подписчиков", "directions": ["Япония", "Корея", "Китай"], "tags": ["Под ключ", "481К подписчиков", "Активный"], "telegram": "auto_zakazz25", "phone": "-", "site": "https://autozakaz.ru", "manager": "-", "region": "Вся Россия", "featured": false, "avatar": "АЗ", "color": "av-green", "yandex": "https://yandex.ru/maps/org/avtozakaz_ru/140791872893/", "google": "https://g.co/kgs/opDGBJW", "gis2": "https://2gis.ru/vladivostok/firm/70000001033755425", "instagram": "https://www.instagram.com/auto_zakaz25", "vk": "https://vk.com/auto_zakaz25", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/auto_zakazz25", "youtube": "https://www.youtube.com/@Autozakazru", "rutube": "", "whatsapp": "https://wa.me/79510014888", "tgcontact": "logistAZbot", "onboarded": false, "link": "https://autozakaz.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 23, "name": "Antonbuyauto", "rating": 4.6, "reviews": 340, "years": 4, "delivered": "1500+", "description": "АНТОН БАЙ — Япония, США, ОАЭ под ключ. Честный импортёр с открытыми сделками", "directions": ["Япония", "США", "ОАЭ"], "tags": ["Под ключ", "Открытые сделки"], "telegram": "antonbuyauto", "phone": "-", "site": "", "manager": "-", "region": "Вся Россия", "featured": false, "avatar": "https://cdn4.telesco.pe/file/q2jW7tmoSpKIz1ijBSYi-OJWIyKpjkFP1QE7mQJ3gS0XNkah1RZGqFQGMP6PM0o3NeopLcfeVlxYvDo9zuaqfBJpZeS9TxJBF_1CDsEm_PMGSugkj1MQ-lFnQ7rRvIOKLNwFjclCoJoY484GjPKdcpv8_-W0vnc-dHjKvNy5ZhroGG1DCZkCAqaIVsMEInI5iBOo_xEIXSaPZx1MlQ9U3x6Cg6RnVwXcw0UzkqCKAkWn2Z9JdRz8L-n8H3UVJbEEqazFAMTaqfYHK22RjfB15HJWg6rR5rqjKJ88b-mM4PLQ_fqsMSl-kZZJc1qoVbjdjn1frlxACf8lvw3EHvS37w.jpg", "color": "av-gold", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/anton_buy_auto/", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79648545500", "tgcontact": "antonbuyauto", "onboarded": false, "link": "https://t.me/antonbuyauto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 24, "name": "Shapcars", "rating": 4.6, "reviews": 410, "years": 5, "delivered": "2000+", "description": "Более 50 авто из ОАЭ в наличии. Параллельный импорт, доставка под ключ", "directions": ["ОАЭ", "Китай", "Корея"], "tags": ["Сток ОАЭ", "Параллельный импорт", "50+ авто"], "telegram": "shapcars", "phone": "-", "site": "https://shapcars.ru", "manager": "-", "region": "Вся Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=shapcars.ru&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/shapcars/67222033341/", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001105735685", "instagram": "", "vk": "https://vk.ru/nikolayshapcars", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/@shapcars8316", "rutube": "https://rutube.ru/channel/40181937", "whatsapp": "https://wa.me/79259335313", "tgcontact": "nikolay_s1", "onboarded": false, "link": "https://shapcars.ru", "egrulVerified": true, "egrulYear": "2025", "reviewsList": [], "city": null}, {"id": 25, "name": "Dolgov Auto", "rating": 4.6, "reviews": 290, "years": 4, "delivered": "1200+", "description": "DOLGOV AUTO — импорт авто под ключ. Прозрачные сделки, реальные отзывы", "directions": ["Китай", "Корея", "США"], "tags": ["Под ключ", "Прозрачные сделки"], "telegram": "dolgov_auto", "phone": "-", "site": "https://dolgov-au.ru", "manager": "-", "region": "Вся Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=dolgov-au.ru&sz=128", "color": "av-blue", "yandex": "https://yandex.ru/maps/org/dolgov_avto/52757118511/reviews/?ll=131.951188,43.123136&z=15", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001051314579/tab/reviews", "instagram": "https://www.instagram.com/dolgov_auto_/", "vk": "https://vk.com/dolgov_auto1", "avito": "", "drom": "", "autoru": "https://dolgov-auto.ru/?utm_source=2gis", "max": "http://max.ru/dolgov_auto1", "youtube": "https://youtube.com/@dolgovauto", "rutube": "http://rutube.ru/channel/24849557/?utm_source=2gis", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://dolgov-au.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 26, "name": "Wanna-Car", "rating": 4.6, "reviews": 180, "years": 3, "delivered": "800+", "description": "Привезём автомобиль под ключ из любой страны. Прозрачные условия", "directions": ["Китай", "Корея", "США", "Европа"], "tags": ["Под ключ", "Любая страна"], "telegram": "WannaCarSales", "phone": "-", "site": "https://wanna-car.ru", "manager": "-", "region": "Вся Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=wanna-car.ru&sz=128", "color": "av-green", "yandex": "https://yandex.ru/maps/org/wanna_car/113510669140/", "google": "", "gis2": "", "instagram": "https://www.instagram.com/wanna.car", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79256006777", "tgcontact": "WannaCarSales", "onboarded": false, "link": "https://wanna-car.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 27, "name": "CarExport", "rating": 4.7, "reviews": 550, "years": 6, "delivered": "2800+", "description": "Авто из Европы, Кореи, Китая и США. Доставка от 14 дней. Покупка в кредит", "directions": ["Европа", "Корея", "Китай", "США"], "tags": ["Кредит", "14 дней", "Чебоксары"], "telegram": "carexport", "phone": "8(927)997-12-42", "site": "https://car-export.online", "manager": "-", "region": "Чебоксары, вся Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=car-export.online&sz=128", "color": "av-green", "yandex": "", "google": "", "gis2": "https://2gis.ru/cheboksary/firm/70000001092059362/tab/reviews", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "https://auto.ru/diler/cars/used/carexport_krasnodar/", "max": "http://max.ru/carexport", "youtube": "", "rutube": "http://rutube.ru/channel/48104636", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://car-export.online", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Чебоксары"}, {"id": 28, "name": "OTRADACARS", "rating": 4.7, "reviews": 380, "years": 5, "delivered": "3000+", "description": "Авто из Европы, Кореи, Японии, Китая, ОАЭ и Казахстана. Офис в Московской области. Договор с клиентом", "directions": ["Европа", "Корея", "Япония", "Китай", "ОАЭ"], "tags": ["Договор", "Московская обл", "Казахстан"], "telegram": "OTRADACARS", "phone": "8 909 914 03 09", "site": "https://otradacars.ru", "manager": "-", "region": "Московская область", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=otradacars.ru&sz=128", "color": "av-green", "yandex": "https://yandex.ru/maps/org/otradacars/24299216646/reviews/", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001095309118/tab/reviews", "instagram": "https://www.instagram.com/otradacars/", "vk": "", "avito": "https://www.avito.ru/brands/d5275d39ebfc9f26749f0ee28e73ad2c/all/avtomobili", "drom": "https://auto.drom.ru/dealer343486/", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@Otradacars", "rutube": "https://rutube.ru/channel/49318665", "whatsapp": "https://wa.me/79099140309", "tgcontact": "olegzhibrovotradacars", "onboarded": false, "link": "https://otradacars.ru", "egrulVerified": true, "egrulYear": "2026", "reviewsList": [], "city": null}, {"id": 29, "name": "Юнион Авто", "rating": 4.7, "reviews": 1200, "years": 10, "delivered": "10000+", "description": "С 2014 года подбор и доставка авто с аукционов Японии, Кореи, Китая, США, ОАЭ и Европы. 10 000+ клиентов", "directions": ["Япония", "Корея", "Китай", "США", "ОАЭ", "Европа"], "tags": ["С 2014 года", "10К клиентов", "Спецтехника"], "telegram": "", "phone": "-", "site": "https://unionauto.org", "manager": "-", "region": "Вся Россия", "featured": false, "avatar": "https://unionauto.org/static/img/admin/logo/logo.svg", "color": "av-gold", "yandex": "https://yandex.ru/maps/org/avto_yunion/115880394483/", "google": "", "gis2": "https://2gis.ru/moscow/firm/4504127920486585", "instagram": "", "vk": "https://vk.com/unionauto_org", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/@unionauto125", "rutube": "", "whatsapp": "https://wa.me/74957487000", "tgcontact": "", "onboarded": false, "link": "https://unionauto.org", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 30, "name": "АвтоИмпорт", "rating": 4.7, "reviews": 890, "years": 5, "delivered": "4000+", "description": "Поставщик авто с внутренних рынков Китая, Японии, Кореи, Европы, США и ОАЭ. Выгода от 400 000 руб", "directions": ["Китай", "Япония", "Корея", "Европа", "США", "ОАЭ"], "tags": ["Выгода от 400К", "Под ключ", "Бот подбора"], "telegram": "avtoimport_russia", "phone": "-", "site": "http://aipart.ru", "manager": "-", "region": "Вся Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=aipart.ru&sz=128", "color": "av-blue", "yandex": "https://yandex.ru/maps/org/avtoimport/139369295010/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "http://aipart.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 31, "name": "Prim-Auto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Аукционы японии по продаже авто из Японии. На этой странице актуальные лоты с аукционов Японии Онлайн на русском языке. Цены, фото и характеристики.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "prim_auto", "phone": "-", "site": "https://prim-auto.com/auction/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=prim-auto.com&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/primavto/243577977262/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://prim-auto.com/auction/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 32, "name": "Jplife", "rating": 4.5, "reviews": 0, "years": 16, "delivered": "-", "description": "Автомобили под заказ из Японии, Китая и Кореи с доставкой по России. Подбор, проверка, расчет полной стоимости, оформление документов. Более 100 000 автомобилей в каталоге, статистика аукционов, а так", "directions": ["Не указано"], "tags": ["Аукционы", "В наличии"], "telegram": "JapanLife_answers", "phone": "-", "site": "https://jplife.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=jplife.ru&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/dzhapan_layf/1791775635/reviews/", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001019729982/tab/reviews?m=131.887178,43.11114/15", "instagram": "https://www.instagram.com/_japanlife_", "vk": "", "avito": "", "drom": "https://auto.drom.ru/japanlife/", "autoru": "", "max": "https://max.ru/japanlife", "youtube": "https://www.youtube.com/channel/UCKFm5cFPBTkUci874cg3-Mw", "rutube": "https://rutube.ru/channel/25939011", "whatsapp": "", "tgcontact": "JapanLife_answers", "onboarded": false, "link": "https://jplife.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 33, "name": "Carwin", "rating": 4.5, "reviews": 0, "years": 9, "delivered": "-", "description": "Страница 1 из 5 1 Японские автоаукционы онлайн Японские автоаукционы онлайн позволят Вам ознакомиться с актуальными предложениями на ближайших торгах. Аукцион автомобилей в Японии – это прекрасная воз", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "carwin_ru", "phone": "-", "site": "https://carwin.ru/japanauc/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://carwin.ru/templates_files/images/logo.png", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/carwin_ru/201995099465/reviews/", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001080620006", "instagram": "", "vk": "https://vk.ru/carwinru", "avito": "", "drom": "", "autoru": "https://auto.ru/logbook/carwin-avtosalon-s-plokhoy-reputatsiey-i-takim-zhe-otnosheniem-i_6fce6c64-526e-4f27-9f40-b93c5a3096ef/", "max": "", "youtube": "https://www.youtube.com/channel/UCzmWNboMW6ow5pcN4l3XmjQ", "rutube": "", "whatsapp": "", "tgcontact": "carwin_official", "onboarded": false, "link": "https://carwin.ru/japanauc/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 34, "name": "Luxavtoprigon", "rating": 4.5, "reviews": 0, "years": 4, "delivered": "-", "description": "Конечная стоимость авто на 25-30% ниже, чем аналогичной машины приобретенной в РФ. На мировых аукционах выбор авто огромен. Все автомобили привозятся в идеальном состоянии и с гарантией 4.000 км..", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "", "phone": "-", "site": "https://luxavtoprigon.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=luxavtoprigon.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://luxavtoprigon.ru/", "egrulVerified": true, "egrulYear": "2022", "reviewsList": [], "city": null}, {"id": 35, "name": "Arnold-Auto", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "США | ОАЭ | Европа | Китай | Корея | Аукционы | Porsche Cayenne Turbo оснащен 4,0-литровым двигателем V8 с двойным турбонаддувом, который выдает 541 лошадиную силу и 567 фунт-футов крутящего момента.", "directions": ["Китай", "Корея", "США", "ОАЭ", "Европа"], "tags": ["Аукционы"], "telegram": "arnoldauto_bot", "phone": "-", "site": "https://arnold-auto.com/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=arnold-auto.com&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://instagram.com/arnold.auto", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79509456666", "tgcontact": "arnoldauto_bot", "onboarded": false, "link": "https://arnold-auto.com/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 36, "name": "Autocreativ", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Autocreativ осуществляет параллельный импорт авто из Азии, Америки и Европы. Команда профессионалов обеспечивает подбор автомобиля под заказ , а также подготавливает и предоставляет авто из наличия.", "directions": ["США"], "tags": ["Параллельный импорт", "В наличии"], "telegram": "autocreativ_232", "phone": "-", "site": "https://autocreativ.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=autocreativ.ru&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/autocreativ/182453445035/reviews/", "google": "", "gis2": "https://2gis.ru/spb/firm/70000001094292750", "instagram": "https://www.instagram.com/autocreativ_import/", "vk": "https://vk.com/autocreativ_232", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/autocreativ_232", "youtube": "https://www.youtube.com/@Autocreativ", "rutube": "", "whatsapp": "https://wa.me/79643901976", "tgcontact": "AUTOCREATIV_bot", "onboarded": false, "link": "https://autocreativ.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 37, "name": "Todes-Avto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Импорт авто под заказ Привозим автомобили из США , Кореи, Китая, Японии, Европы и ОАЭ под ключ Полный цикл: подбор, проверка, выкуп, логистика, таможня и передача клиенту.", "directions": ["США", "ОАЭ"], "tags": ["Под ключ"], "telegram": "todes_avto", "phone": "#ERROR!", "site": "https://todes-avto.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://todes-avto.ru/assets/logo-full.png", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/todes_avto/4793886829/", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://todes-avto.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 43, "name": "Autoimport.Group", "rating": 4.5, "reviews": 0, "years": 18, "delivered": "-", "description": "Официальный сайт Группы компаний Автоимпорт. У нас можно удобно подобрать автомобиль, а также воспользоваться спецпредложениями на покупку, Trade-in. Изучите наш каталог автомобилей прямо ...", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "-", "site": "https://autoimport.group/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=autoimport.group&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/avtoimport_group/21277162928/reviews/", "google": "", "gis2": "https://2gis.ru/novosibirsk/firm/70000001067853338/tab/reviews", "instagram": "https://www.instagram.com/autoimportgroup/", "vk": "https://vk.com/moskvich_tula", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://autoimport.group/", "egrulVerified": true, "egrulYear": "2008", "reviewsList": [], "city": null}, {"id": 44, "name": "Autoimport.Toyota-T", "rating": 4.5, "reviews": 0, "years": 7, "delivered": "-", "description": "Официальный дилер по параллельному импорту автомобилей в Туле. Toyota, Lexus, GMC и другие марки с ЭПТС и гарантией 2 года. Доставка из Китая, Европы, США, ОАЭ.", "directions": ["Япония", "США", "ОАЭ"], "tags": ["Параллельный импорт"], "telegram": "autoimport31", "phone": "-", "site": "https://autoimport.toyota-t.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=autoimport.toyota-t.ru&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/toyota_tsentr_avtoimport/51134544610/", "google": "", "gis2": "", "instagram": "https://www.instagram.com/auto_import/", "vk": "https://vk.com/toyotat", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "autoimport_sales", "onboarded": false, "link": "https://autoimport.toyota-t.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 46, "name": "Incars-Avto", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "Пригнать машину в Россию под ключ. Цены с доставкой и растаможкой. Автомобили из Китая, Кореи, Японии, Грузии, США, Европы. Каталог автомобилей из-за границы с пробегом и без.", "directions": ["США"], "tags": ["Под ключ", "Растаможка"], "telegram": "", "phone": "-", "site": "https://incars-avto.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=incars-avto.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://incars-avto.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 47, "name": "Autocapital", "rating": 4.5, "reviews": 0, "years": 18, "delivered": "-", "description": "Купить авто под заказ с растаможкой. Доставка авто под заказ из США, Европы, Китая, Кореи в Россию. Закажите авто из-за границы с аукциона и площадок через Autocapital. Автоимпорт из-за рубежа без пос", "directions": ["США"], "tags": ["Растаможка", "Аукционы"], "telegram": "autocapitalru", "phone": "-", "site": "https://autocapital.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://autocapital.ru/wp-content/uploads/2022/12/autocapital-1.png", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001047617439", "instagram": "https://www.instagram.com/autocapital.ru", "vk": "https://vk.com/autocapitalby", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://autocapital.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 48, "name": "CarsKorea", "rating": 4.5, "reviews": 0, "years": 18, "delivered": "-", "description": "Привозим авто без посредников под ключ с выгодой от 800 000 руб. 8(800)505-35-43. Оставьте заявку @carskoreasupport. Мы представлены в следующих городах: г. Москва г. Санкт-Петербург г. Краснодар г. Х", "directions": ["Корея"], "tags": ["Под ключ"], "telegram": "carskoreashop", "phone": "8 (800) 505-35-43", "site": "https://carskorea.shop", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://carskorea.shop/images/logo.svg", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/carskorea/20342654033/reviews/", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001082532472/tab/reviews", "instagram": "", "vk": "https://vk.com/carskorea", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@carskoreashop", "rutube": "", "whatsapp": "", "tgcontact": "carskoreasupport", "onboarded": false, "link": "https://carskorea.shop", "egrulVerified": true, "egrulYear": "2008", "reviewsList": [], "city": "Санкт-Петербург"}, {"id": 49, "name": "Anycar.Pro", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "AnyCar — подбор и доставка авто из Кореи и Китая в Россию. Купите автомобиль под заказ с гарантией, проверкой и растаможкой.", "directions": ["Не указано"], "tags": ["Растаможка"], "telegram": "anycar123", "phone": "-", "site": "https://anycar.pro/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=anycar.pro&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/anycar/157131260104/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/channel/UC0ZT43K_t6218pV9Kpudo0g", "rutube": "", "whatsapp": "https://wa.me/79384876888", "tgcontact": "", "onboarded": false, "link": "https://anycar.pro/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 50, "name": "Autogermanika", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Автомобилей из Кореи , Европы и Китая . Подберем автомобиль под ваш бюджет. Инвестируйте в автомобиль без переплат посредникам. Звоните и узнайте подробности о наличии и под заказ .", "directions": ["Не указано"], "tags": ["В наличии"], "telegram": "autogermanika", "phone": "-", "site": "https://autogermanika.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=autogermanika.ru&sz=128", "color": "av-gray", "yandex": "https://yandex.com/maps/org/autogermanika/71664691583/reviews/", "google": "", "gis2": "https://2gis.ru/kemerovo/firm/704215722761031/tab/reviews", "instagram": "https://www.instagram.com/giper06071982/", "vk": "https://vk.com/public218277439", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://autogermanika.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 51, "name": "Es-Transit", "rating": 4.5, "reviews": 0, "years": 8, "delivered": "-", "description": "Заказать звонок. Авто из Китая новые и бу под заказ . На 30–40% дешевле. Привезли более 12.000 машин . Доставка по всей России.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "-", "site": "https://es-transit.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=es-transit.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001040793207/tab/reviews", "instagram": "https://www.instagram.com/estransit.ru", "vk": "https://vk.com/estransit", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@estransit_stoyanka", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://es-transit.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 52, "name": "Automotive-China", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Мы предлагаем автомобили из Европы , Объединенных Арабских Эмиратов , Кореи и Китая. У нас вы можете заказать автомобили различных классов и ценовых категорий, включая как широко известные модели на р", "directions": ["США", "ОАЭ"], "tags": ["Импорт авто"], "telegram": "", "phone": "-", "site": "https://automotive-china.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=automotive-china.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/@automotive_china", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://automotive-china.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 54, "name": "Altais-Cars", "rating": 4.5, "reviews": 0, "years": 28, "delivered": "-", "description": "Авто до 160 л.с. из Европы , США , Кореи и Китая. Ниже рынка РФ на 20%. Доставим за 1 месяц. Лизинг для юр.лиц и Trade In. Авто под заказ из Европы , США , Кореи и Китая.Доставка авто из Европы через", "directions": ["США"], "tags": ["Импорт авто"], "telegram": "altais_cars", "phone": "-", "site": "https://altais-cars.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=altais-cars.ru&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/altais_avto/197552180061/reviews/", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001101168697/tab/reviews", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@AltaisCars", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://altais-cars.ru/", "egrulVerified": true, "egrulYear": "2025", "reviewsList": [], "city": null}, {"id": 55, "name": "Авто из Европы / Авто Импорт", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Мы профессионально подбираем, проверяем и доставляем авто с европейских аукционов и автосалонов: прозрачная история, полное сопровождение сделки, гарантия юридической чистоты.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "auto_import_cars_ru", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://cdn4.telesco.pe/file/oC0qGpWbTEfostt8bP0XYHHbnEdjcRTqYcF0guVSZc0yJygrGgKRpNkbiYAXXcQOrHax-GKgTFk9X3YH3ilrCCNmCSB63YDg_4KsRjPUOhyKdr3hCMFvqDXLGKtOUQVFjJAsTLmJf3GW6HsdvhkrM8wQhOu8eOUlF0qtuv24c57Mcks7rc5RrhYfHoVS5G6GGiw8X0M1LqQMcijTbknUt1i3H0PH_qVKEzRg5HjWWSXiOMHNGjLBQHOrGnnj6jkbn5MwU2RTle5IiD_psnlmHeBah0AkVOnz5btT36LfHpLeMetHB_BX82LYTPiTPHu9Ex1uJz0F0KvcJ7PqgjQUZw.jpg", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/kaliningrad/firm/70000001099314380", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79999145052", "tgcontact": "", "onboarded": false, "link": "https://t.me/auto_import_cars_ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 56, "name": "Авто из Европы / Авто Импорт ПРО", "rating": 4.5, "reviews": 0, "years": 7, "delivered": "-", "description": "Авто из Европы / Авто Импорт ПРО (@auto_import_cars_rus) – Публичный Telegram-канал на русском языке в категории «Транспорт». На канал подписано 7.4 тыс.. Присоединяйтесь и следите за обновлениями.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "auto_import_cars_rus", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://cdn4.telesco.pe/file/Kds5xRD9qxZjvRmUP1najPiisalPuhhxNUbDAo5FsLP1MkjTHbwnh0R8qehG77X1ykybnFWPwCdWFKkpjwFRXEwRVB4MGWvql0oM3bIkQ-Rkdcp5--nbqWkwWgG5T9MMEl4puCqoMqt1RUWdL8FVDVfefL019JCl54BcTfDqa-CiQ-1czIUwx9fuq5949K52LzBvSmlSQDU_HLtgVB2jOmXzA-1ObufrtBNzsyBIVdbkyL_s0Vhvehvel8oaR7TAfRnvzkhlIGhVhmhzRof8dUzuaSCJAkY38f7YgAQet3hWl3WnwpLBLHxHmicoHPVjmbwZJOAeOd7PlhxOuGOCwQ.jpg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "https://www.avito.ru/all/avtomobili/yevropeyskiye-ASgBAgICAUSE0RL8yNoR", "drom": "", "autoru": "http://americanauto.ru/?utm_source=2gis", "max": "", "youtube": "https://youtube.com/@americanauto_msk", "rutube": "", "whatsapp": "", "tgcontact": "T4_Vladimir", "onboarded": false, "link": "https://t.me/auto_import_cars_rus", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 60, "name": "LimCars", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "компания, поставляющая автомобили напрямую из Южной Кореи, Китая, Японии и ОАЭ. Telegram, WhatsApp. 48 автомобилей из Китая, Кореи и Японии — от 830 000 до 11 066 000 ₽ под ключ. В этом выпуске показы", "directions": ["ОАЭ"], "tags": ["Под ключ"], "telegram": "", "phone": "-", "site": "https://vk.ru/limcars", "manager": "-", "region": "Россия", "featured": false, "avatar": "LIM", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/spb/firm/70000001090270624", "instagram": "", "vk": "https://vk.com/limcars", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/@Lim_Cars", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://vk.ru/limcars", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 62, "name": "Япония Экспорт", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Авто под заказ напрямую с аукционов Японии, Кореи и Китая. Самый подробный калькулятор расчёта стоимости. Нет скрытых комиссий и переплат. Работаем по договору. Подберем автомобиль под ваши цели, зада", "directions": ["Япония", "Корея", "Китай"], "tags": ["Аукционы"], "telegram": "", "phone": "-", "site": "https://auto-auc.online/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=auto-auc.online&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/-/CTWUyH8j", "google": "", "gis2": "https://2gis.ru/omsk/firm/70000001074988575", "instagram": "", "vk": "https://vk.ru/japanexport", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/japanexport", "youtube": "https://youtube.com/channel/UCuMPfSQkjN1r96fypL4N-hw", "rutube": "", "whatsapp": "https://wa.me/79953545725", "tgcontact": "", "onboarded": false, "link": "https://auto-auc.online/", "egrulVerified": true, "egrulYear": "2025", "reviewsList": [], "city": null}, {"id": 63, "name": "ТокиДоки", "rating": 4.5, "reviews": 0, "years": 18, "delivered": "-", "description": "Авто из Японии. Онлайн аукционы. Аукцион фиксированных цен. Цены на авто.Конечные цены в рублях в России с аукционов Японии под ключ. Рекомендуем рассматривать авто от 2011 года выпуска с аукционными", "directions": ["Не указано"], "tags": ["Под ключ", "Аукционы"], "telegram": "", "phone": "-", "site": "https://tokidoki.su/stat/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://tokidoki.su/img/ui/logo.svg", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/novosibirsk/firm/141265771514420", "instagram": "", "vk": "", "avito": "", "drom": "https://auto.drom.ru/tokidoki/", "autoru": "", "max": "https://max.ru/tokidoki_russia", "youtube": "https://www.youtube.com/@tokidoki-avtomobili", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://tokidoki.su/stat/", "egrulVerified": true, "egrulYear": "2008", "reviewsList": [], "city": null}, {"id": 66, "name": "Честный Импорт", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Премиальный импорт автомобилей под заказ из Кореи и Китая: подбор, прозрачный расчёт стоимости под ключ, доставка и растаможка.", "directions": ["Не указано"], "tags": ["Под ключ", "Растаможка"], "telegram": "chest_mihail_import_bot", "phone": "-", "site": "https://chest-import.com/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://chest-import.com/logo.svg", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/chestny_import/126230337292/", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001051493537", "instagram": "https://instagram.com/chest_perekup", "vk": "", "avito": "", "drom": "https://auto.drom.ru/dealer344903/", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@chest_perekup", "rutube": "", "whatsapp": "", "tgcontact": "chest_mihail_import_bot", "onboarded": false, "link": "https://chest-import.com/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 67, "name": "GazTormoz", "rating": 4.5, "reviews": 0, "years": 10, "delivered": "-", "description": "Купить автомобиль под ключ с доставкой. Заказ новых машин по выгодной цене, подбор авто по индивидуальным запросам. Привезем авто в любой регион. Каталог автомобилей с актуальной стоимостью. Подробнос", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "gaztormoz3", "phone": "8 499 385 0000", "site": "https://gaztormoz.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://gaztormoz.ru/logo.svg", "color": "av-gray", "yandex": "https://yandex.com/maps/org/gaztormoz/20254639697/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/gaztormoz_ru", "avito": "https://www.avito.ru/brands/gaztormoz/all/avtomobili?sellerId=9960417e73ac8b8a869f700e01db1e67", "drom": "https://auto.drom.ru/gaztormoz/", "autoru": "https://auto.ru/diler/cars/used/gaztormoz_moskva/", "max": "", "youtube": "https://www.youtube.com/@gaztormoz", "rutube": "https://rutube.ru/channel/29206091", "whatsapp": "", "tgcontact": "gaztormoz3", "onboarded": false, "link": "https://gaztormoz.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 68, "name": "EncarRus", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "А доставка до Москвы займет от 1.5 до 2.5 месяцев с момента оплаты, в зависимости от способа перевозки. Кто подбирает автомобили и кому мы платим, если вы находитесь в Москве? У нас в Корее своя офици", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "encarrus", "phone": "-", "site": "https://encarrus.ru/korea/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=encarrus.ru&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/enkarrus/127330784276/reviews/", "google": "", "gis2": "https://2gis.ru/vdn/firm/70000001080007816/tab/reviews", "instagram": "", "vk": "https://vk.ru/encarrus", "avito": "https://www.avito.ru/brands/i164221373", "drom": "", "autoru": "", "max": "https://max.ru/EncarRUS", "youtube": "https://youtube.com/@EncarRUS", "rutube": "", "whatsapp": "", "tgcontact": "encarrus_manager_bot", "onboarded": false, "link": "https://encarrus.ru/korea/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 74, "name": "China Trade", "rating": 4.5, "reviews": 0, "years": 2, "delivered": "-", "description": "Доставка авто из Китая под ключ. Выгодные условия, работаем по договору. Консультации и поддержка на каждом этапе, бесплатный осмотр в Китае.", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "CCT_manager", "phone": "-", "site": "https://jptrade.ru/chinacar/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=jptrade.ru&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/china_trade/53924782216/", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001064921623/tab/reviews", "instagram": "https://www.instagram.com/japantradevl", "vk": "https://vk.com/japantrade", "avito": "https://www.avito.ru/brands/ad183bebd051f18ac0fe4f526003f7fb", "drom": "https://hongqi.drom.ru/", "autoru": "https://china-auto.ru/", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "CCT_manager", "onboarded": false, "link": "https://jptrade.ru/chinacar/", "egrulVerified": true, "egrulYear": "2024", "reviewsList": [], "city": null}, {"id": 107, "name": "AutoImport Russia", "rating": 4.5, "reviews": 0, "years": 2, "delivered": "-", "description": "AutoImport Russia | Авто из Европы (@autoimportrussiarf) – Публичный Telegram-канал на русском языке в категории «Транспорт».", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "autoimportrussiarf", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://cdn4.telesco.pe/file/aSNDtJSxjucrSkZblMg_xURlZXgl2mAxKd3orPYdcw0SG0Uuac1ZiSmGQlVGvSytgngtvHMXE_b4s2n0QI5UA8RhddEXNKQczJkCPOOu5oOM9PNPWt8uGXKYbvomsmnWmMzggGDb6j5nig4CMGeg2C10IVVPehj_B6P2cKwhYeLW5j63B5k8VDnfdU4Deh3mc75091OmzLHlMQgrsHREm4pFT0WCmVD1HqUKE62sIPVvkoKHvc_qqWlMqaS45gv9OCBnDcwCM3OIEg-ukIEnOp1c5AJ2zMTLqhtSctFSnTUXPv0s5fww3A9zpwEu-qDc1_XpanFNdNn4ikSTVcTL4Q.jpg", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/staroskol/firm/8444777582325860", "instagram": "https://www.instagram.com/autoimport.moscow/", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/@mister.autoimport", "rutube": "", "whatsapp": "", "tgcontact": "Andrey_AutoImportRussia", "onboarded": false, "link": "https://t.me/autoimportrussiarf", "egrulVerified": true, "egrulYear": "2024", "reviewsList": [], "city": null}, {"id": 61, "name": "Автомобили из Кореи и Китая на заказ", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Перейти в telegram канал · Delicious breakfast · Coffee to go · Italian pizza · Больше информации и кейсов о привезенных автомобилях в нашем Телеграм-канале. Переходи и подписывайся: Надёжный контроль", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "-", "site": "https://limeeauto-tg.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=limeeauto-tg.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "https://www.avito.ru/brands/i19009498", "drom": "", "autoru": "https://sunrise-auto.ru/pskov/", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://limeeauto-tg.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 108, "name": "Телеграм канал Levcar", "rating": 4.5, "reviews": 0, "years": 2, "delivered": "-", "description": "Каждую среду и пятницу в режиме реального времени на канале рассчитываем любой интересующий вас автомобиль", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "levcar_125", "phone": "-", "site": "https://www.levcar125.ru/telegram-canal", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://static.tildacdn.com/tild3435-3039-4631-b364-316364366461/logo.svg", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001050856358/tab/reviews", "instagram": "", "vk": "https://vk.com/levcar125_ru", "avito": "", "drom": "", "autoru": "", "max": "http://max.ru/levcar", "youtube": "https://www.youtube.com/@lev125", "rutube": "", "whatsapp": "https://api.whatsapp.com/send/?phone=79940088118", "tgcontact": "", "onboarded": false, "link": "https://www.levcar125.ru/telegram-canal", "egrulVerified": true, "egrulYear": "2024", "reviewsList": [], "city": null}, {"id": 109, "name": "Авто Азия", "rating": 4.5, "reviews": 0, "years": 12, "delivered": "-", "description": "Привезем автомобиль с аукциона Японии с чистой историей и родным пробегом", "directions": ["Япония"], "tags": ["Аукционы"], "telegram": "autoasia25", "phone": "-", "site": "https://auto-asia25.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://static.tildacdn.com/tild6637-3731-4332-b461-623632336563/logo_1.svg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/auto_azia", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/channel/UC4VL7w6Gm6oRRy0bUh2z3HQ", "rutube": "", "whatsapp": "https://wa.me/79941022449", "tgcontact": "", "onboarded": false, "link": "https://auto-asia25.ru/", "egrulVerified": true, "egrulYear": "2017", "reviewsList": [], "city": null}, {"id": 64, "name": "Ярдрей - Авто", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Авторский проект Ярдрей-авто. Автомобили из Америки, Японии, Германии, Кореи, ОАЭ и Китая. Выгодная цена под ключ в РФ и никаких допов! Авторский проект Андрея Подшивалова.", "directions": ["ОАЭ"], "tags": ["Под ключ"], "telegram": "yardrey_auto", "phone": "-", "site": "https://auto.yardrey.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://auto.yardrey.ru/wp-content/uploads/yardrey-auto-1024x452.png", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/yardrey_avto/78875813247/", "google": "", "gis2": "https://2gis.ru/khimki/firm/70000001096237211/tab/reviews", "instagram": "", "vk": "https://vk.com/yardrey", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@Yardrey2", "rutube": "", "whatsapp": "http://wa.me/74997194141", "tgcontact": "yardrey_auto_reception", "onboarded": false, "link": "https://auto.yardrey.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 110, "name": "Долгов Авто - Машины из Кореи,Японии,Китая.", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "⚡️⚡️⚡️⚡️Приветствуем новых подписчиков! Мы, компания Долгов Авто, занимаемся импортом автомобилей из Южной Кореи, Китая и Японии с гарантией и доставкой под ключ. 🛞 ключи у Вас от 20 дней 🛞 экономия о", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "dolgov_auto", "phone": "-", "site": "https://dolgov-auto.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://dolgov-auto.ru/wp-content/uploads/2026/03/header_logo.svg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://dolgov-auto.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 70, "name": "АИ Авто", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Написать в Telegram. Авто под ключ. Без переплат.«Тигуан вышел 2 693 000 плюс 230 000 доставка до Москвы. Всё это сразу прописали в договоре, потом ничего не менялось».", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "", "phone": "-", "site": "https://ai-import.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://ai-import.ru/assets/logo.webp", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/artem_ivan_auto", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@Ivan_Artem_Auto", "rutube": "https://rutube.ru/channel/49398988", "whatsapp": "https://wa.me/79259078545", "tgcontact": "", "onboarded": false, "link": "https://ai-import.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 71, "name": "AutoShoot", "rating": 4.5, "reviews": 0, "years": 3, "delivered": "-", "description": "Автомобили из Европы под ключ. Прозрачно подбираем, проверяем и доставляем авто из Европы, Кореи, США и Японии. Договор, отчёты и гарантия. Быстрый расчёт Как это работает. Договор и проверка истории", "directions": ["США"], "tags": ["Под ключ"], "telegram": "", "phone": "-", "site": "https://autoshoot.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://autoshoot.ru/wp-content/uploads/2026/04/12345.png", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://autoshoot.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 72, "name": "Antares Auto", "rating": 4.5, "reviews": 0, "years": 13, "delivered": "-", "description": "Доставка автомобилей с аукционов Японии, а также из Кореи и Китая. Фиксированная комиссия, договор, юридическая чистота сделки. На рынке с 2013 года.", "directions": ["Япония", "Корея", "Китай"], "tags": ["С аукциона", "Растаможка под ключ"], "telegram": "Antaresauto_Viktor", "phone": "8 (800) 550 21 91", "site": "https://antaresjp.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=antaresjp.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001007465714", "instagram": "https://www.instagram.com/antaresauto/", "vk": "https://vk.com/antaresauto", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/id253714921433_biz", "youtube": "https://www.youtube.com/antaresavto", "rutube": "https://rutube.ru/u/AntaresAvto/", "whatsapp": "https://wa.me/79025058595", "tgcontact": "Antaresauto_Viktor", "onboarded": false, "link": "https://antaresjp.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 73, "name": "American Auto", "rating": 4.5, "reviews": 0, "years": 13, "delivered": "-", "description": "Премиальные автомобили из США, Европы и Кореи под заказ, в наличии и в пути. Подбор, расчёт стоимости, доставка, таможня и оформление. Автосалон в Москве.", "directions": ["США", "Европа", "Корея"], "tags": ["В наличии", "Под заказ"], "telegram": "american_auto_msk", "phone": "+7 991 640-51-59", "site": "https://americanauto.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=americanauto.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/americanautomsk", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@americanauto_msk", "rutube": "https://rutube.ru/channel/42939696/", "whatsapp": "", "tgcontact": "american_auto_msk", "onboarded": false, "link": "https://americanauto.ru/", "egrulVerified": true, "egrulYear": "2023", "reviewsList": [], "city": null}, {"id": 111, "name": "China.Sferacar", "rating": 4.5, "reviews": 0, "years": 11, "delivered": "-", "description": "Продажа Авто из Китая под заказ - Китайские автомобили - «СфераГрупп».Авто под заказ. В этом разделе вы можете ознакомиться с ассортиментом популярных моделей из Китая, а также количеством проданных в", "directions": ["Китай"], "tags": ["Импорт авто"], "telegram": "china_sferacar_web_bot", "phone": "-", "site": "https://china.sferacar.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=china.sferacar.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/sferacar.ru_china/", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79586097071", "tgcontact": "china_sferacar_web_bot", "onboarded": false, "link": "https://china.sferacar.ru/", "egrulVerified": true, "egrulYear": "2015", "reviewsList": [], "city": null}, {"id": 112, "name": "СЕВЕР АВТО", "rating": 4.5, "reviews": 0, "years": 18, "delivered": "-", "description": "СЕВЕР АВТО Авто под заказ из Китая, Кореи и ЯпонииДоставка авто от 20 до 45 дней.Подписывайтесь на наш Telegram и MAX-канал. Будьте первыми, кто узнает о выгодных...", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "88006005095", "site": "https://severdv.online/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://severdv.online/netcat_files/c/sever_avto_logo.svg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "http://instagram.com/severdv.pro", "vk": "https://vk.com/id517064194", "avito": "https://www.avito.ru/brands/severdv.pro/all", "drom": "https://auto.drom.ru/sever_dv/", "autoru": "https://ptz-sever-auto.ru/", "max": "https://max.ru/severdvpro", "youtube": "", "rutube": "https://rutube.ru/channel/30857495", "whatsapp": "https://wa.me/79089734464", "tgcontact": "", "onboarded": false, "link": "https://severdv.online/", "egrulVerified": true, "egrulYear": "2015", "reviewsList": [], "city": null}, {"id": 113, "name": "Japan Star", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Онлайн аукционы автомобилей в Японии без регистрации на русском языке с ценами в рублях.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "", "phone": "-", "site": "https://jpstar.ru/auktsiony/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=jpstar.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/Japan_auction/", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://jpstar.ru/auktsiony/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 114, "name": "JpAuc.ru", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "Купить авто с аукциона Японии под заказ: живые лоты без регистрации, аукционные листы, марка, модель, кузов, оценка, цена и дата ближайших торгов. Доставка авто из Японии во Владивосток и по России.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "", "phone": "79089981010", "site": "https://jpauc.ru/japan/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://jpauc.ru/logo3d.png", "color": "av-gray", "yandex": "https://yandex.com/maps/org/jpauc/46610605484/reviews/", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001036219794/tab/reviews", "instagram": "", "vk": "https://vk.com/jpauc", "avito": "", "drom": "https://auto.drom.ru/dealer13773/", "autoru": "", "max": "", "youtube": "https://youtube.com/channel/UCIQliPLC9z9P6wi-tnLEB9g", "rutube": "", "whatsapp": "https://wa.me/79089981010", "tgcontact": "", "onboarded": false, "link": "https://jpauc.ru/japan/", "egrulVerified": true, "egrulYear": "2018", "reviewsList": [], "city": "Владивосток"}, {"id": 75, "name": "Avtoban.Org", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Покупка автомобилей с аукционов Японии с доставкой в Москву, online аукционы с фото на русском, статистика японских аукционов. Работаем по договору, даём гарантию на авто, скидываем фотоотчёты.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "", "phone": "-", "site": "https://avtoban.org/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://avtoban.org/netcat_files/c/logo_avtoban.svg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/avtoban.ru/", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://avtoban.org/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 77, "name": "West-Motors.De", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Купить авто из США, Китая, Кореи, Европы и ОАЭ в Германию, Германию под ключ. ✓ Официальный договор ✓ Растаможка ✓ Доставка под заказ ✓ Без скрытых комиссий.", "directions": ["США", "ОАЭ"], "tags": ["Под ключ", "Растаможка"], "telegram": "", "phone": "-", "site": "https://west-motors.de/", "manager": "-", "region": "Берлин, Германия (офис)", "featured": false, "avatar": "https://west-motors.de/images/logo.svg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://west-motors.de/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Берлин"}, {"id": 78, "name": "Emirate Cars", "rating": 4.5, "reviews": 0, "years": 16, "delivered": "-", "description": "Мы занимаемся подбором и выкупом автомобилей с аукционов США под ключ.", "directions": ["США", "ОАЭ"], "tags": ["Под ключ", "Аукционы"], "telegram": "", "phone": "71502987269", "site": "https://emirate-cars.com/", "manager": "-", "region": "Баку, Азербайджан (офис)", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=emirate-cars.com&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/emirate_cars/37214759498/", "google": "", "gis2": "", "instagram": "https://www.instagram.com/ula_dubai", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@ula_dubai", "rutube": "", "whatsapp": "https://wa.me/971502987269", "tgcontact": "", "onboarded": false, "link": "https://emirate-cars.com/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Баку"}, {"id": 80, "name": "РОЛЬФ", "rating": 4.5, "reviews": 0, "years": 35, "delivered": "-", "description": "Рольф - крупнейший автодилер по продаже авто в России. Более 72 брендов новых и подержанных автомобилей. Специальные предложения и акции.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "rolf_official_bot", "phone": "84556095311", "site": "https://www.rolf.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=rolf.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001055851271", "instagram": "https://www.instagram.com/rolfcompany/", "vk": "https://vk.com/rolfcompany", "avito": "https://www.avito.ru/all/avtomobili?q=рольф", "drom": "https://auto.drom.ru/rolf-himki/", "autoru": "https://auto.ru/dealer-net/rolf/", "max": "https://max.ru/rolf_company", "youtube": "https://www.youtube.com/c/ROLFCompany", "rutube": "", "whatsapp": "", "tgcontact": "rolf_official_bot", "onboarded": false, "link": "https://www.rolf.ru/", "egrulVerified": true, "egrulYear": "2021", "reviewsList": [], "city": null}, {"id": 81, "name": "Прим Автодилер", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Заказ авто из Китая, Японии и Кореи ⚡️ Выгода от 300 тыс руб | Напрямую без посредников | Новые и б/у автомобили Японские, европейские, китайские авто под ключ с доставкой в ваш город 📍 Написать нам ⭢", "directions": ["Китай"], "tags": ["Под ключ", "Без посредников"], "telegram": "autodealer_manager", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://cdn4.telesco.pe/file/ItDsXDyTw07dGEekg34AhXU_WjXwdWgfVZO38HLIVL9_9QxKkQoYZdnGf4lsse_ZrMtHO0O1RFOhauXIzd4h7VYTmjK5YXqwrLr4ej-F3vtXH-SQiRyafWIVHclW2NfWIKNJRrq8j5kQ_QB9mnfASPWik9c55O90oBCr0Ha-9jzOXdUYg8jh9rB1_BcpliGZonJXE26wyHafVgIOsUJReSGS9Vlvvcw6xJXEokJ9EAB-ARpNKvvxcHx2JqNeXhmExPqE8yOtC_GXugkipVmL8KI9KTX9DNV0Eu427vJxAQ9-KBb4YlVEoE4ZO8UTCKeEOd3Z0fXFya28b6vZfs9VEQ.jpg", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/prim_avtodiler/45762870314/reviews/", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001075315231/tab/info", "instagram": "https://www.instagram.com/prim_autodealer/", "vk": "https://vk.com/prim_autodealer", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/@prim_autodealer_", "rutube": "", "whatsapp": "https://wa.me/79141724142", "tgcontact": "autodealer_manager", "onboarded": false, "link": "https://t.me/autodealer_manager", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 115, "name": "MY AUTO", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Подбор, покупка и доставка авто из Японии, Южной Кореи и Китая с полной прозрачностью и фиксированными этапами", "directions": ["Япония", "Корея", "Китай"], "tags": ["Под ключ", "В наличии", "Аукционы"], "telegram": "myauto_premium", "phone": "+7 (902) 077-77-53", "site": "https://my-auto.ru", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=my-auto.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/id253911506450_biz", "youtube": "https://www.youtube.com/@MYAUTO.GLOBAL", "rutube": "https://rutube.ru/channel/75613601", "whatsapp": "https://wa.me/79020777753", "tgcontact": "myautopremium", "onboarded": false, "link": "https://my-auto.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 79, "name": "MAJORKA IMPORT", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Наш каталог автомобилей которые сейчас в продаже и можно заказать! Связаться @zakazautomajorka. Офис: г.Москва, ЦАО, Олимпийский проспект 12. View in Telegram. Preview channel.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "parallel_majorka_import", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://cdn4.telesco.pe/file/Zo9VRKEnIRl9JSwTTSNOlmEq_1VKEk2abPuXukRyBKpkfE_nYqykQfm2F4wcvWBpmvISvKSk5N5h1mil2C2i5xU89TeyjKlMA6b3VO7GgNvgRZOFhKbBfRj0PLdqh_oS8jCIx7OhYQr7VVETFzFDFVnKaEyjDKrTuWEUvqfJtoDPqsXKr1-1ow9ygOSSdM9NkFo6keJGO55MFNrp2VR2bHlOHkqDaUGw9ApMnDW_i2fkZAG48Qx9uNJq5rpW0Zc5MwuHhfZq-VdoGvSDIR9PQjNtK8Ak9Mh3bMOGUhETjuyKnM--WpASLSRZ2QokpOGZcvfDm3D0UYb-kqafSOSoFA.jpg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/parallel_majorka_import", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Москва"}, {"id": 82, "name": "KOREX", "rating": 4.5, "reviews": 0, "years": 6, "delivered": "-", "description": "Подбор и доставка автомобилей из Китая , Кореи и Японии под ключ: проверка, аукционы, выкуп, логистика и растаможка. Авто в наличии и под заказ с прозрачным расчетом стоимости и сопровождением сделки.", "directions": ["Не указано"], "tags": ["Под ключ", "Растаможка", "Аукционы", "В наличии"], "telegram": "korex_official", "phone": "82109926097", "site": "https://korex-auto.com/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://korex-auto.com/netcat_files/c/logo.svg", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001078785468", "instagram": "https://www.instagram.com/korex_kr", "vk": "https://vk.com/korex_official", "avito": "", "drom": "https://www.drom.ru/world/china/", "autoru": "https://auto.ru/cars/vendor-chinese/all/for-order/", "max": "", "youtube": "https://www.youtube.com/@KOREX_OFFICIAL", "rutube": "", "whatsapp": "https://wa.me/821099260978", "tgcontact": "KorexKorea", "onboarded": false, "link": "https://korex-auto.com/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 84, "name": "Autoshtab", "rating": 4.5, "reviews": 0, "years": 4, "delivered": "-", "description": "Авто под заказ из Китая, Кореи, ОАЭ , США и Европы - дешевле рынка от 350 тыс. ₽. Заказать и купить автомобиль под ключ с доставкой и растаможкой в Москве .", "directions": ["США", "ОАЭ"], "tags": ["Под ключ", "Растаможка"], "telegram": "", "phone": "79672429742", "site": "https://autoshtab.com/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=autoshtab.com&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/im", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/id183114490083_bot", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://autoshtab.com/", "egrulVerified": true, "egrulYear": "2019", "reviewsList": [], "city": null}, {"id": 85, "name": "Fast Wheel", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Привезем автомобиль из Европы под ключ: проверка, выкуп, логистика, таможенное оформление и передача в РФ. Получите подбор и расчет стоимости.Подбор, проверка, выкуп и доставка авто из ОАЭ , Европы ,", "directions": ["США", "ОАЭ"], "tags": ["Под ключ"], "telegram": "#NAME?", "phone": "85714285714", "site": "https://fast-wheel.ru/avto-iz-evropy", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=fast-wheel.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/message/XWA6EFI3QOH6F1", "tgcontact": "", "onboarded": false, "link": "https://fast-wheel.ru/avto-iz-evropy", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 87, "name": "Hotcar.Online", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "аукционы Японии. Заказать авто.Перекупы покупают битые авто в Японии, восстанавливают и продают по рыночным ценам. На японских Аукционах. вы получаете. Юридически чистый авто.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "", "phone": "79046254912", "site": "https://hotcar.online/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=hotcar.online&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/hotcar_online/220049264686/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/hotcar.online", "avito": "https://www.avito.ru/brands/i180656013", "drom": "https://auto.drom.ru/avtoregion25/", "autoru": "https://auto.ru/diler/cars/used/hotcar_online_vladivostok/omoda/", "max": "", "youtube": "https://youtube.com/channel/UCQGKUGEaO774Z4WGAIgAtSw", "rutube": "", "whatsapp": "https://wa.me/79046254912", "tgcontact": "", "onboarded": false, "link": "https://hotcar.online/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 88, "name": "Auto Fact", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "Импорт автомобилей в Россию из Германии, Кореи и Китая. Полное сопровождение: подбор, покупка авто из-за границы, растаможка, ЭПТС. Официальный договор, прозрачные цены.", "directions": ["Не указано"], "tags": ["Под ключ", "Растаможка"], "telegram": "autofactpodbor", "phone": "8-3561336161", "site": "https://afpodbor.ru/carorder", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=afpodbor.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/public211546645", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/channel/UCodhSHGNBH0YgNvS7K11Asg", "rutube": "", "whatsapp": "", "tgcontact": "autofact_work", "onboarded": false, "link": "https://afpodbor.ru/carorder", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 89, "name": "InCars", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Стремительно развивающаяся компания InCars, завоевавшая любовь и доверие сотен довольных клиентов. Экспертный подход к подбору автомобилей.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "7-6630343265", "site": "https://in-cars.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=in-cars.ru&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/incars/90402342311/reviews/", "google": "", "gis2": "https://2gis.ru/krasnodar/firm/70000001096913526/tab/reviews", "instagram": "", "vk": "https://vk.com/club229536317", "avito": "https://www.avito.ru/brands/1b7ecd550fae967ca66f99502573edbf", "drom": "https://auto.drom.ru/interautochina/", "autoru": "https://auto.ru/profile/124253382/", "max": "", "youtube": "", "rutube": "https://rutube.ru/u/incars", "whatsapp": "https://wa.me/79183275611", "tgcontact": "", "onboarded": false, "link": "https://in-cars.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 90, "name": "TAT IMPORT AVTO", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "ТАТИМПОРТАВТО | Авто из Кореи и Китая под ключ, а также подбор авто по РФ Привозим авто напрямую - без переплат и посредников. Доставка за 30-45 дней Помощь с оплатой и русификацией Работаем по всей Р", "directions": ["Не указано"], "tags": ["Под ключ", "Без посредников"], "telegram": "tatimoprtavto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://cdn4.telesco.pe/file/TTOOiCMnGGMfWkL6Gfp6wjiaZR15Bj-olU-jSmsJ149jP8sgcgSnDjxbU-46GAqa6PVcL-qu8ensQl0iHSOzGyQqRtjrvH_tdHRVZAZHNioRiGhr3RhMf7V1oXqbNN4fPKNs2ESGeVA7D90p44ZXv_C1pOLAHvARuj_6FOlffSckbcsMWXWTeUJe9JBRYrCZlMoJEzQ0aMi-zmpOKdsTIGjV9hNGjRZAUsexvIYyqYUZEsNDipn2Hwg16beEeZR6Bw2JrpAOrS18KUO6RdPqEQmMq-WRD1Sr3Iacxem9q3QyhULtEjedEx-jeI0hpgR5Tsal78Y_bE50XLonnWNCKg.jpg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/tatimoprtavto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 92, "name": "Autolegal", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "канал. В Телеграм. Делаем весь пакет документов начиная от растаможки до электронного ПТС. ЭПТC СБКТС. Официалы.Стоимость ПОД КЛЮЧ в Москве.", "directions": ["Не указано"], "tags": ["Под ключ", "Растаможка"], "telegram": "autolegal", "phone": "-", "site": "https://autoleg.ru/telegram-kanal-premium-auto-korea-kitay-usa", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=autoleg.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.ru/autolegg", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "autoleg_ru", "onboarded": false, "link": "https://autoleg.ru/telegram-kanal-premium-auto-korea-kitay-usa", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 93, "name": "Элит Экспресс", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Пригон авто из Европы в РФ. Подбор, проверка, таможня, доставка, постановка на учёт. Полное сопровождение, гарантия юридической чистоты. Лучшие цены на рынке!", "directions": ["Не указано"], "tags": ["Без посредников"], "telegram": "ElitEkspress1", "phone": "-", "site": "https://euroautotrade.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=euroautotrade.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "igor_manaager", "onboarded": false, "link": "https://euroautotrade.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 116, "name": "OkAuto", "rating": 4.5, "reviews": 0, "years": 10, "delivered": "-", "description": "Подбираем самые надёжные машины на вторичном рынке. Без ограничений по количеству осмотров. Двойная проверка специалистами. Привозим авто из Европы, США и Кореи. Сопровождаем сделки на всех этапах.", "directions": ["США"], "tags": ["Импорт авто"], "telegram": "", "phone": "71336380425", "site": "https://xn----7sbecl6a1adbchqs.xn--p1ai/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=xn----7sbecl6a1adbchqs.xn--p1ai&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/ok_avtopodbor/14983072089/reviews/?ll=30.202689,59.985903&z=15", "google": "", "gis2": "", "instagram": "https://instagram.com/okauto.podbor", "vk": "https://vk.com/okauto_podbor", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/channel/UC8BLp7xpv9uwZspfu9qikQA", "rutube": "", "whatsapp": "https://wa.me/79533405402", "tgcontact": "", "onboarded": false, "link": "https://xn----7sbecl6a1adbchqs.xn--p1ai/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 95, "name": "Азия Авто Микс", "rating": 4.5, "reviews": 0, "years": 7, "delivered": "-", "description": "Полное сопровождение сделки. Берём на себя таможенное оформление и доставку до вашего города.Подбираем авто под ваш бюджет и пожелания, показываем варианты.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "asia_auto_mix", "phone": "7 800 101-29-49", "site": "https://asia-auto-mix.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://asia-auto-mix.ru/images/logo.svg", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/aziya_avto_miks/152099807944/reviews/", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001094671729?m=131.96576,43.153054/14", "instagram": "", "vk": "https://vk.com/asiaautomix", "avito": "https://www.avito.ru/brands/asia_auto_mix", "drom": "https://auto.drom.ru/asia_auto_mix/", "autoru": "", "max": "https://max.ru/u/f9LHodD0cOIddhQUn95vVySTfT3hys9euZPZJLQ-kwmJUOLMnvdZq6GkNSw", "youtube": "https://youtube.com/channel/UC2dIsAq9JiRGCzldbcA4ziQ", "rutube": "", "whatsapp": "https://wa.me/79140651505", "tgcontact": "", "onboarded": false, "link": "https://asia-auto-mix.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 97, "name": "AUTOCOM", "rating": 4.5, "reviews": 0, "years": 15, "delivered": "-", "description": "Авто под заказ из Европы, США, Кореи и Китая — 15 лет в автобизнесе, офисы-шоурумы в Москве, Минске и Краснодаре, более 10 менеджеров, работа без посредников напрямую с аукционами.", "directions": ["Европа", "США", "Корея", "Китай"], "tags": ["Аукционы"], "telegram": "AUTOCOMINFO", "phone": "#ERROR!", "site": "https://autocom.by/", "manager": "-", "region": "Беларусь", "featured": false, "avatar": "FRE", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://autocom.by/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Краснодар"}, {"id": 98, "name": "Tiger Cars", "rating": 4.5, "reviews": 0, "years": 18, "delivered": "-", "description": "Всем привет! Меня зовут Тигран.Подбираю и доставляю автомобили из Европы, США, Кореи и Китая 🚗 ️Авто под ключ — под ваш бюджет и задачи. Прозрачность на каждом этапе, цены ниже рынка РФ 💼📞 +7 904 065-", "directions": ["США"], "tags": ["Под ключ"], "telegram": "TJ_cars", "phone": "7 904 065-81-16", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://cdn4.telesco.pe/file/mLOKNwRwNRmpepxHnnvimP9TPvvnteR-OjbBPGHHzgEY3EqoP5tOTzMb1yCMuvgL4y5NjhUbmcqA4qxGEwmgvtd8PPjEQou7_D1yxgsWE9pQGLqeEJuAXzKVA-ZtwryiJLz0RphDhduAILO6ia4fVZ2XpEaMceES0M_l5wVFJvF57yt8ZP0Q5asNELWMRRkPV3hjYRMp-sjv6_3kuhFG5h32KWrLs0MCHmwNKta7kPXesbeEhOdMzI1W0IE85uj4McsAcCs5u9r6e8yLYGVwekkp84-Yqff4tFNmPW_W4FNJMEuFYMIpvs5_OTH_LnqhWf5oriT90INV-J6D7U1tYQ.jpg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "mistr_tigar", "onboarded": false, "link": "https://t.me/TJ_cars", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 96, "name": "Exclusive cars", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "Купить премиальный автомобиль напрямую из Германии, США, ОАЭ и Китая. Подбор, проверка, доставка и растаможка под ключ. Более 70 автомобилей в наличи", "directions": ["США", "ОАЭ"], "tags": ["Под ключ", "Растаможка", "В наличии", "Без посредников"], "telegram": "exclusivecars227", "phone": "84323674285", "site": "https://exclusive-cars.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=exclusive-cars.ru&sz=128", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/exclusive_cars/82202971375/", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/channel/UCQRpFOXA10O_6AKqYAidlxA", "rutube": "", "whatsapp": "https://wa.me/79160665993", "tgcontact": "", "onboarded": false, "link": "https://exclusive-cars.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 117, "name": "Avtoimportrus", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Дальше — работа только за нашей командой: подбор вариантов, проверка истории, покупка авто, транспортировка и страхование груза, фотоопись авто, отправка в Россию, таможенное оформление, ЭПТС.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "-", "site": "https://avtoimportrus.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=avtoimportrus.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://avtoimportrus.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 106, "name": "AVADGE", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Автосалон-шоурум в Москве. Импорт новых автомобилей и с пробегом под ключ — от подбора до выдачи в РФ. Фиксированная цена, юридическая гарантия, конфигурации BMW, Audi, Mercedes-Benz, Porsche.", "directions": ["Европа"], "tags": ["Под ключ"], "telegram": "avadge", "phone": "-", "site": "https://avadge.com/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://avadge.com/assets/images/logo.webp", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/avadge/90486411628/", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://avadge.com/", "egrulVerified": true, "egrulYear": "2025", "reviewsList": [], "city": null}, {"id": 99, "name": "RUS AUTO IMPORT", "rating": 4.5, "reviews": 0, "years": 4, "delivered": "-", "description": "⭐⭐⭐⭐⭐ Параллельный импорт новых и б/у авто под ключ ✅ Растаможка за 3 дня! ✅ Доставка в любой город РФ и СНГ! ✅ Проверка авто по 50+ параметрам!", "directions": ["Не указано"], "tags": ["Под ключ", "Растаможка", "Параллельный импорт"], "telegram": "isnefedov", "phone": "79152339123", "site": "https://rus-auto-import.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://rus-auto-import.ru/images/site/premium-auto-logotype.png", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://rus-auto-import.ru/", "egrulVerified": true, "egrulYear": "2014", "reviewsList": [], "city": null}, {"id": 100, "name": "E.N.CARS", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Китайские автомобили купить в Москве - Автосалон E.N.CARS. Самая быстрая доставка автомобилей из Китая в Москву. Гарантия лучшей цены!Как мы работаем. Наш сервис позволяет приобрести машину без лишних", "directions": ["Китай"], "tags": ["Импорт авто"], "telegram": "encarschat", "phone": "7 925 305-55-25", "site": "https://e-n-cars.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://e-n-cars.ru/ui/img/logo.svg", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/encars_msk", "vk": "https://vk.com/encars", "avito": "https://www.avito.ru/moskva/avtomobili/kitayskiye-ASgBAgICAUSE0RKAydoR", "drom": "https://www.drom.ru/catalog/chinese/", "autoru": "", "max": "https://max.ru/id771805180753_biz", "youtube": "https://www.youtube.com/@ENCars", "rutube": "", "whatsapp": "https://wa.me/79253055525", "tgcontact": "", "onboarded": false, "link": "https://e-n-cars.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 102, "name": "ЖеняВозит", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "ЖеняВозит — привоз и продажа автомобилей из Китая, Кореи и Японии. Подбор, проверка, доставка и сопровождение сделки.Позвонить. Не откладывай покупку на потом — звони сейчас! Телеграм канал. Больше ав", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "", "phone": "79829827979", "site": "https://vozitavto.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "https://www.google.com/s2/favicons?domain=vozitavto.ru&sz=128", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "o029oo", "onboarded": false, "link": "https://vozitavto.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 101, "name": "АвтоИмпорт Россия", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Доставим авто с бензиновым, электрическим или дизельным двигателем, а также спец.технику. Полностью берём ответственность за покупку и импорт авто в РФ, а также обеспечим получение полного пакета доку", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "-", "site": "https://avtoimportrussia.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/avtoimport_avto_s_probegom/189030384694/", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.ru/ai_auto", "avito": "https://www.avito.ru/brands/i153947850", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://avtoimportrussia.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 119, "name": "Авто из Кореи и Китая CarsKorea", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Привозим авто без посредников под ключ с выгодой от 800 000 руб. 8(800)505-35-43. Оставьте заявку @carskoreasupport. Мы представлены в следующих городах: г. Москва г. Санкт-Петербург г. Краснодар г. Х", "directions": ["Корея"], "tags": ["Под ключ", "Без посредников"], "telegram": "carskoreashop", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "https://www.drom.ru/world/korea/", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/carskoreashop", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Санкт-Петербург"}, {"id": 103, "name": "BidCars", "rating": 4.5, "reviews": 0, "years": 8, "delivered": "-", "description": "Telegram-канал BidCars — отобранные выгодные лоты из СШАПодписаться. Авто из США в Беларусь. Каталог лотов Copart и IAAI: поиск по VIN и номеру лота, доставка и сопровождение.Покупка, доставка и раста", "directions": ["США"], "tags": ["Под ключ", "Растаможка", "Аукционы"], "telegram": "", "phone": "75298212065", "site": "https://bid-cars.by/", "manager": "-", "region": "Россия", "featured": false, "avatar": "BID", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/bidcars.by", "vk": "https://vk.ru/bidcars", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "bid_cars_bot", "onboarded": false, "link": "https://bid-cars.by/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 104, "name": "АА1", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Автомобильное агентство №1 в Минске. Заказ автомобилей из Европы с аукционов и дилеров, выкуп и продажа авто. Калькулятор стоимости авто из Европы. Звоните: +375 29 619-70-00...", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "", "phone": "75296197000", "site": "http://aa1.by/", "manager": "-", "region": "Россия", "featured": false, "avatar": "АА1", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "EuropeAuto_bot", "onboarded": false, "link": "http://aa1.by/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Минск"}, {"id": 105, "name": "MADO", "rating": 4.5, "reviews": 0, "years": 10, "delivered": "-", "description": "Цены на автомобили. Автомобили из Японии. Каталог авто с аукционов Японии с ценами в России.Экономия вашего времени и полное сопровождение сделки от покупки до доставки в практически любой город РФ.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "mado_asia_cars", "phone": "8 (800) 700-23-18", "site": "https://mado.group/", "manager": "-", "region": "Россия", "featured": false, "avatar": "ЦЕН", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/mado_group", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@MADOGROUP", "rutube": "https://rutube.ru/channel/38922515", "whatsapp": "https://api.whatsapp.com/send?phone=79025240295", "tgcontact": "", "onboarded": false, "link": "https://mado.group/", "egrulVerified": true, "egrulYear": "2018", "reviewsList": [], "city": null}, {"id": 120, "name": "Solution Tracker Auto", "rating": 4.5, "reviews": 0, "years": 18, "delivered": "-", "description": "Добро пожаловать на канал!🤝 🚘Мы - команда честных перекупщиков, помогающих вам с покупкой и продажей автомобилей! ️Наша миссия - предложить только лучшие и выгодные авто для вас! Не упустите шанс купи", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "solutiontrackerauto", "phone": "75385086453", "site": "https://tgsearch.org/channel/25168929302", "manager": "-", "region": "Россия", "featured": false, "avatar": "TGS", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/vitaleskoles", "avito": "https://tgsearch.org/search?query=https://link.avito.ru/go?to=https%3A%2F%2Fnwparts.ru%2Fp29586", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "tgschatbot", "onboarded": false, "link": "https://tgsearch.org/channel/25168929302", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 122, "name": "Долгов Авто", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Импорт авто/мото из Китая, Южной Кореи и Японии с гарантией и доставкой под ключ! Экономия от 300.000 рублей Доставка от 20 до 45 дней Бесплатный расч… Если у вас установлено приложение, вы можете сра", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "", "phone": "72607900672", "site": "https://max.ru/dolgov_auto1", "manager": "-", "region": "Россия", "featured": false, "avatar": "MAX", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/green_max_hotel/1115324192/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.ru/max.platform", "avito": "", "drom": "https://auto.drom.ru/ford/s-max/", "autoru": "", "max": "https://max.ru/dolgov_auto1", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://max.ru/dolgov_auto1", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 123, "name": "Autocom — авто под заказ", "rating": 4.5, "reviews": 0, "years": 15, "delivered": "-", "description": "Авто из Европы, США, Кореи и Китая под заказ.Открыты в Москве, Минске и Краснодаре, где есть в наличии автомобили из Европы, США, Кореи и Китая. Нужна консультация? Оставьте заявку!", "directions": ["США"], "tags": ["В наличии"], "telegram": "", "phone": "75296666286", "site": "https://autocom.by/", "manager": "-", "region": "Россия", "featured": false, "avatar": "AUT", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/autocom.by", "vk": "https://vk.com/myautocom", "avito": "https://www.avito.ru/brands/i173065453/all?sellerId=192399b6ada1cd90aa1590d3818765ac", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/375296666286", "tgcontact": "", "onboarded": false, "link": "https://autocom.by/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Краснодар"}, {"id": 124, "name": "FranceAuto", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "Авто под заказ из европы, кореи, США.Более 5 лет мы работаем с европейским рынком и помогаем клиентам в Беларуси покупать автомобили из Европы, Америки и Кореи под заказ — прозрачно, безопасно и без с", "directions": ["США"], "tags": ["Импорт авто"], "telegram": "", "phone": "70402334745", "site": "https://franceauto.by/", "manager": "-", "region": "Россия", "featured": false, "avatar": "FRA", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/franceauto.by", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/375291446600", "tgcontact": "FranceAUTOUSA_bot", "onboarded": false, "link": "https://franceauto.by/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 125, "name": "Лиса рулит", "rating": 4.5, "reviews": 0, "years": 4, "delivered": "-", "description": "Автосалон «Лиса рулит» Елены Лисовской — параллельный импорт новых и б/у авто из Китая, Кореи, Японии, Европы и США, кредит, лизинг, трейд-ин, доставка под ключ.", "directions": ["Китай", "Корея", "Япония", "Европа", "США"], "tags": ["Автосалон", "В наличии и под заказ"], "telegram": "lisarulitsales", "phone": "+7 (909) 999-08-70", "site": "https://lenalisa.ru", "manager": "-", "region": "Москва", "featured": false, "avatar": "ЛИС", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/lisarulit777", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@lenalisa33", "rutube": "", "whatsapp": "https://wa.me/79099990870", "tgcontact": "", "onboarded": false, "link": "https://lenalisa.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Москва"}, {"id": 126, "name": "VladTD", "rating": 4.5, "reviews": 0, "years": 4, "delivered": "-", "description": "Автомобили под заказ из Японии, Китая и Южной Кореи — команда блогера Владислава Кислицына, с 2022 года привезли 1000+ авто, честная комиссия без скрытых платежей, полное сопровождение сделки.", "directions": ["Япония", "Китай", "Корея"], "tags": ["Под заказ", "Полное сопровождение"], "telegram": "VladTD_official", "phone": "+7 (993) 955-01-27", "site": "https://vladtd.ru", "manager": "-", "region": "Новосибирск", "featured": false, "avatar": "VLA", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/vladTD", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/@vladTD", "rutube": "", "whatsapp": "", "tgcontact": "zakaz_VladTD", "onboarded": false, "link": "https://vladtd.ru", "egrulVerified": true, "egrulYear": "2024", "reviewsList": [], "city": "Новосибирск"}, {"id": 128, "name": "Авто из Китая под заказ с доставкой по России", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Калькулятор Telegram канал Канал в MAX.Новости таможни и ввоза авто из Китая. Практическая информация о ввозе и таможенном оформлении автомобилей. Автомобили из Китая на логистическом терминале перед", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "79958710973", "site": "https://vdklogistic.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79958710973", "tgcontact": "", "onboarded": false, "link": "https://vdklogistic.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 131, "name": "Автосалон Независимость", "rating": 4.5, "reviews": 0, "years": 15, "delivered": "-", "description": "Все отзывы. Параллельный импорт: KIA, HYUNDAI, RENAULT, SKODA, NISSAN, TOYOTA в Москве | Независимость. Параллельный импорт автомобилей в Москве — это выгодный способ купить новую машину по более низк", "directions": ["Корея", "Япония"], "tags": ["Параллельный импорт"], "telegram": "nzvsmstauto", "phone": "70098586244", "site": "https://nezavisimost.ru/parallel", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/nezavisimost/143673624066/", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001081125131/tab/reviews", "instagram": "", "vk": "https://vk.com/club231609343", "avito": "https://www.avito.ru/moskva?q=автосалон+независимость", "drom": "", "autoru": "https://dolgov-auto.ru/?utm_source=2gis", "max": "https://max.ru/c", "youtube": "https://youtube.com/@auto_nzvsmst", "rutube": "https://rutube.ru/channel/65463639", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://nezavisimost.ru/parallel", "egrulVerified": true, "egrulYear": "2011", "reviewsList": [], "city": null}, {"id": 132, "name": "РУЛИКОЛЕСА - Импорт автомобилей", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "РУЛИКОЛЕСА — импорт и продажа автомобилей без пробега по РФ. Подбор, доставка, таможенное оформление — полное сопровождение сделки. 350+ отзывов, рейтинг 5 звёзд.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "ruli_kolesa", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "РУЛ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "https://www.avito.ru/brands/i5457561/all/transport?sellerId=c1191116b624e9fe7c9d87745ec18780", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/ruli_kolesa", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 133, "name": "Автовыбор", "rating": 4.5, "reviews": 0, "years": 10, "delivered": "-", "description": "Помогаем выбрать, проверить и доставить автомобиль. Полная диагностика, юридическое сопровождение, страхование. Авто из Японии, Китая и России.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "79676303003", "site": "https://xn----7sbdbcax4b5acwt3j.xn--p1ai/", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/avtovybor/212881395529/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/autoviborekb", "avito": "", "drom": "https://auto.drom.ru/dealer346278/", "autoru": "", "max": "https://max.ru/autoviborekb", "youtube": "https://www.youtube.com/channel/UCmrb3M_KF-1WLvzdgXbohbQ", "rutube": "", "whatsapp": "https://wa.me/79676303003", "tgcontact": "", "onboarded": false, "link": "https://xn----7sbdbcax4b5acwt3j.xn--p1ai/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 135, "name": "ES Transit Premium", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Telegram канал. estransit23@yandex.ru. Москва, Тюменский пр., 5, стр. 2, этаж 4, офис 416.Прозрачные условия и гарантия качества. Срок доставки — до 20 дней. YouTube канал @estransit · 173 тыс. подпис", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "estransitru", "phone": "#ERROR!", "site": "https://estransit-premium.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "ЯНД", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/estransit", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "estransitvip14", "onboarded": false, "link": "https://estransit-premium.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Москва"}, {"id": 137, "name": "MOSPODBOR ИМПОРТ", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Подбор и импорт автомобилей из Европы под заказ. Условия и актуальные предложения — в Telegram-канале.", "directions": ["Европа"], "tags": ["Под ключ"], "telegram": "mospodbor_import", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "MOS", "color": "av-gray", "yandex": "https://yandex.com/maps/org/mospodbor/165369882005/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.ru/mospodbor_market", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79776992476", "tgcontact": "", "onboarded": false, "link": "https://t.me/mospodbor_import", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 139, "name": "2BroCars", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Подберём и доставим автомобиль из Китая, Японии или Кореи по вашим критериям с гарантией поставки — все варианты согласуются и торгуются под ваш бюджет.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "8-3865386164", "site": "https://2brocars.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "2BR", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/krasnodar/firm/70000001102787580", "instagram": "", "vk": "https://vk.com/2brocars", "avito": "", "drom": "https://auto.drom.ru/2brocars/", "autoru": "https://dolgov-auto.ru/?utm_source=2gis", "max": "", "youtube": "http://www.youtube.com/@2BRO_CARS", "rutube": "", "whatsapp": "https://wa.me/79181409944", "tgcontact": "", "onboarded": false, "link": "https://2brocars.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 140, "name": "ONTECO", "rating": 4.5, "reviews": 0, "years": 10, "delivered": "-", "description": "Купить авто из Японии. Доставка в Россию. Цены 2026.Почему авто из Японии это выгодно? Привезем за 30 дней. Узнать. Спецтехника с аукционов японии.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "onteco", "phone": "88001014328", "site": "https://onteco.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "ONT", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001078785468", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/@Onteco", "rutube": "", "whatsapp": "https://wa.me/79147007017", "tgcontact": "", "onboarded": false, "link": "https://onteco.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 141, "name": "Premium Import", "rating": 4.5, "reviews": 0, "years": 24, "delivered": "-", "description": "Покупка авто из Японии, Китая и Кореи с доставкой во Владивосток. Легковые, мото- и спецтехника. Premium Import – ваш надежный автопартнёр. +7 (914) 707-88-66.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "79147078866", "site": "https://premium-import.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/premium.import", "vk": "https://vk.com/premium.import", "avito": "https://www.avito.ru/brands/76d4cb097ccf55dd3b0c68540c70d647/all/avtomobili", "drom": "https://auto.drom.ru/dealer338643/", "autoru": "https://auto.ru/reseller/123806085/all/", "max": "", "youtube": "https://www.youtube.com/@PREMIUM_IMPORT", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://premium-import.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Владивосток"}, {"id": 146, "name": "FASTS-CAR", "rating": 4.5, "reviews": 0, "years": 8, "delivered": "-", "description": "Автомобили из Японии, Кореи и Китая напрямую. Работаем без посредников. Доставка по всей России. Отчеты о каждом авто в Telegram.Организуем доставку до вашего города и помогаем с растаможкой.", "directions": ["Не указано"], "tags": ["Растаможка", "Без посредников"], "telegram": "", "phone": "79084501200", "site": "https://www.fasts-car.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "FAS", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/fasts_car", "vk": "https://vk.com/fasts_cars", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://www.fasts-car.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 147, "name": "Delivery Cars", "rating": 4.5, "reviews": 0, "years": 6, "delivered": "-", "description": "Telegram канал Подпишитесь на наш Телеграм канал.Мы берём на себя весь процесс: подбор автомобиля под ваш бюджет и задачи, независимую экспертизу перед покупкой, выкуп, международную доставку, растамо", "directions": ["Не указано"], "tags": ["Под ключ", "Растаможка"], "telegram": "AutoDeliveryCars", "phone": "79691247889", "site": "https://delivery-cars.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "DEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/+79895653943", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "DeliveryCars_Manager", "onboarded": false, "link": "https://delivery-cars.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 148, "name": "Крутой момент", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "О нас Этапы Автомобили Отзывы Связаться с нами. Авто бизнес-класса. Авто из Европы под ключ. Крутой момент Европа до двери. Подбираем авто под ваши запросы, проверяем историю и пробег, доставляем с по", "directions": ["Европа"], "tags": ["Под ключ", "Растаможка"], "telegram": "", "phone": "-", "site": "https://krutoymoment.com/", "manager": "-", "region": "Россия", "featured": false, "avatar": "КРУ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/krutoymoment", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://krutoymoment.com/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 155, "name": "Global Car Trade", "rating": 4.5, "reviews": 0, "years": 2, "delivered": "-", "description": "Авто из Южной Кореи, Японии и Китая под заказ — прямой поставщик, опыт более 10 лет, своё представительство в Южной Корее (с 2024 года, ООО «Глобал Кар Трейд»). Двойная проверка авто перед покупкой, п", "directions": ["Корея", "Япония", "Китай"], "tags": ["Без посредников"], "telegram": "globalcartrade", "phone": "8 (800) 350-36-20", "site": "https://globalcartrade.ru/", "manager": "-", "region": "Владивосток", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://globalcartrade.ru/", "egrulVerified": true, "egrulYear": "2024", "reviewsList": [], "city": "Владивосток"}, {"id": 156, "name": "Прим Автодилер | Заказ авто", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Заказ авто из Китая, Японии и Кореи ⚡️ Выгода от 300 тыс руб | Напрямую без посредников | Новые и б/у автомобили Японские, европейские, китайские авто под ключ с доставкой в ваш город 📍 Написать нам ⭢", "directions": ["Китай"], "tags": ["Под ключ", "Без посредников"], "telegram": "prim_autodealer", "phone": "-", "site": "http://prim-autodealer.ru", "manager": "-", "region": "Россия", "featured": false, "avatar": "ПРИ", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/prim_avtodiler/45762870314/reviews/", "google": "", "gis2": "https://2gis.ru/vladivostok/firm/70000001075315231/tab/reviews", "instagram": "", "vk": "https://vk.com/prim_autodealer", "avito": "https://www.avito.ru/brands/e99b5bba2b737a5526ea76e84f14d50b", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/@prim_autodealer_", "rutube": "", "whatsapp": "https://wa.me/79141724142", "tgcontact": "", "onboarded": false, "link": "http://prim-autodealer.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 158, "name": "Купить авто по параллельному импорту", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "Параллельный импорт · Параллельный импорт уже доступен скидка до 250 000 ₽ · Бесплатно сделаем осмотр вашего атомобиля. Проведем диагностику и оценку.", "directions": ["Не указано"], "tags": ["Параллельный импорт"], "telegram": "", "phone": "74952552114", "site": "https://car-spot.ru/import/", "manager": "-", "region": "Россия", "featured": false, "avatar": "КУП", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/Carspot_moscow", "avito": "https://www.avito.ru/all/avtomobili/novyy-ASgBAgICAUSGFMbmAQ?q=параллельный+импорт", "drom": "https://auto.drom.ru/dealer341670/", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://car-spot.ru/import/", "egrulVerified": true, "egrulYear": "2014", "reviewsList": [], "city": null}, {"id": 159, "name": "Параллельный импорт автомобилей", "rating": 4.5, "reviews": 0, "years": 12, "delivered": "-", "description": "Из всех автосалонов этот показался самым нормальным. Поэтому и остановились на нем. Хороший оказался и выбор здесь различных моделей ...", "directions": ["Не указано"], "tags": ["Параллельный импорт"], "telegram": "", "phone": "82249999300", "site": "https://xn----7sbeeela8a5bbr2e.xn--p1ai/import/", "manager": "-", "region": "Россия", "featured": false, "avatar": "ПАР", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "https://www.avito.ru/auto-journal/parallelnyy-import-avtomobiley-v-2025-godu-chto-eto-takoe-i-kak-rabotaet", "drom": "https://www.drom.ru/info/misc/97735.html", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://xn----7sbeeela8a5bbr2e.xn--p1ai/import/", "egrulVerified": true, "egrulYear": "2014", "reviewsList": [], "city": null}, {"id": 161, "name": "Lonem", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Премиальные автомобили из Европы, ОАЭ, Кореи, Китая и США — под ваш запрос. Подберём, проверим и поставим авто «под ключ» с полной прозрачностью и юридической чистотой. ПОДОБРАТЬ АВТОМОБИЛЬ. Гарантия", "directions": ["США", "ОАЭ"], "tags": ["Под ключ"], "telegram": "", "phone": "76581152356", "site": "https://lonem.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "LON", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.ru/club234493576", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/id4000025450_biz", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://lonem.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 162, "name": "Tks", "rating": 4.5, "reviews": 0, "years": 30, "delivered": "-", "description": "Параллельный импорт почти сравнялся с официальными поставками. По данным Auto.ru, в июле 2026 года в Россию через альтернативные каналы было ввезено 21,5 тыс. новых автомобилей – на 59% больше, чем го", "directions": ["Не указано"], "tags": ["Параллельный импорт"], "telegram": "", "phone": "76508763226", "site": "https://www.tks.ru/autonews/2026/08/26/0006/yaponskie-i-nemetskie-avtomobili-vozvraschayutsya-v-rossiyu-cherez-parallelnyij-import/", "manager": "-", "region": "Россия", "featured": false, "avatar": "TKS", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/tks/83853707559/", "google": "", "gis2": "https://2gis.ru/moscow/firm/70000001059208635", "instagram": "", "vk": "https://vk.com/tks_center", "avito": "https://www.avito.ru/brands/3179ea477cb9a290a10ef8eaf371929e", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://www.tks.ru/autonews/2026/08/26/0006/yaponskie-i-nemetskie-avtomobili-vozvraschayutsya-v-rossiyu-cherez-parallelnyij-import/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 163, "name": "АйКастомс", "rating": 4.5, "reviews": 0, "years": 8, "delivered": "-", "description": "Растаможка авто из Китая через Приморье: документы, платежи и сроки оформления. Машины ждут оформления на терминале у границы. Платежи и сроки: сколько длится таможенное оформление.Наш Telegram канал.", "directions": ["Не указано"], "tags": ["Растаможка"], "telegram": "icustomslogistics", "phone": "7-800-551-51-47", "site": "https://icustoms.ru/blog/rastamojka_avto_iz_kitaya_cherez_primore_dokumentyi_plateji_i_sroki_oformleniya", "manager": "-", "region": "Россия", "featured": false, "avatar": "АЙК", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/aykastoms/37971664196/reviews/", "google": "", "gis2": "https://2gis.ru/spb/firm/70000001032016412", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79112385811", "tgcontact": "", "onboarded": false, "link": "https://icustoms.ru/blog/rastamojka_avto_iz_kitaya_cherez_primore_dokumentyi_plateji_i_sroki_oformleniya", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 164, "name": "Боравто Аукцион", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Аукцион Боравто - канал для продажи и покупки автомобилей с пробегом.If you have Telegram, you can view and join Боравто Аукцион right away.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "auctionborauto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "БОР", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/boravto_na_ostuzheva/135668736686/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.ru/borauto", "avito": "https://www.avito.ru/brands/boravto", "drom": "https://auto.drom.ru/boravtovrn/used/page2/", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79805520035", "tgcontact": "", "onboarded": false, "link": "https://t.me/auctionborauto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 165, "name": "Москва-Тянья | Международный автомобильный центр", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Продажа новых автомобилей из Европы, Китая, Кореи, Японии и США. Автосервисы и автозапчасти. Наш адрес: Москва, Каширское шоссе, 61, корп. 3а. Метро Домодедовская. Тел: +7 (495) 921-31-01.", "directions": ["США"], "tags": ["Импорт авто"], "telegram": "", "phone": "74959213100", "site": "https://auto-china.group/", "manager": "-", "region": "Россия", "featured": false, "avatar": "МОС", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/moskva_tyanya/192486063229/reviews/", "google": "", "gis2": "https://2gis.ru/moscow/firm/4504127915393913", "instagram": "", "vk": "https://vk.ru/automos", "avito": "https://www.avito.ru/brands/bc1a2b951a31e0651e4d9c35589793e0", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/channel/UCVvb84B5SdvNq-vilVvQ7ZQ", "rutube": "", "whatsapp": "https://wa.me/79269915003", "tgcontact": "", "onboarded": false, "link": "https://auto-china.group/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Москва"}, {"id": 167, "name": "PWA Workshop", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "В статье рассмотрим понятие параллельного импорта автомобилей, разберем преимущества и недостатки данного способа приобретения машины, а также расскажем о том, какие риски могут возникнуть при покупке", "directions": ["Не указано"], "tags": ["Параллельный импорт"], "telegram": "", "phone": "74954455750", "site": "https://favorit-motors.ru/articles/vybor-avtomobilya/chto-takoe-parallelnyy-import-avtomobiley/", "manager": "-", "region": "Россия", "featured": false, "avatar": "PWA", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/favoritmotors", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/channel/UC-jhIRxX0dxCrbjDAKZfc5w", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://favorit-motors.ru/articles/vybor-avtomobilya/chto-takoe-parallelnyy-import-avtomobiley/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 168, "name": "Авто под заказ - Global Car Trade", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Авто под заказ с доставкой по РФ из Кореи, Японии и Китая без посредников http://globalcartrade.ru/", "directions": ["Не указано"], "tags": ["Без посредников"], "telegram": "globalcartrade", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/globalcartrade", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 169, "name": "Bavaria Avto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Почему Bavaria Avto Немецкое качество в каждой сделке Работаем напрямую с Германией Без посредников — выкупаем авто напрямую на немецких площадках.", "directions": ["Не указано"], "tags": ["Без посредников"], "telegram": "", "phone": "-", "site": "https://bavariaavto.com/", "manager": "-", "region": "Россия", "featured": false, "avatar": "BAV", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/samara/firm/70000001055339308", "instagram": "", "vk": "", "avito": "https://www.avito.ru/moskva/vakansii/avtomehanik_-_avtoslesar_2354777597", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79170302393", "tgcontact": "", "onboarded": false, "link": "https://bavariaavto.com/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 170, "name": "Global Auto", "rating": 4.5, "reviews": 0, "years": 3, "delivered": "-", "description": "Привозим автомобили под ключ с аукционов Японии, Кореи и Китая. Работаем с 2023 года, доставили более 1000 авто по всей России. Договор, страхование, фото-видео отчёт.", "directions": ["Не указано"], "tags": ["Под ключ", "Аукционы"], "telegram": "", "phone": "79841509082", "site": "https://global.autocrm-vl.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "GLO", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/global_auto.vl", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/@global_auto25", "rutube": "", "whatsapp": "https://wa.me/79841509082", "tgcontact": "", "onboarded": false, "link": "https://global.autocrm-vl.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 171, "name": "Xn--80Aal9Arbhf.Xn--P1Ai", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "Растаможка авто под ключ с расчётом — СБКТС, ЭПТС, утильсбор в одном месте. Таможенное оформление автомобилей, спецтехники и коммерческого транспорта — растаможка авто из Китая, Кореи и других стран.", "directions": ["Не указано"], "tags": ["Под ключ", "Растаможка"], "telegram": "", "phone": "79037905011", "site": "https://xn--80aal9arbhf.xn--p1ai/", "manager": "-", "region": "Россия", "featured": false, "avatar": "XN-", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/auto.standart.rf", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79037905011", "tgcontact": "", "onboarded": false, "link": "https://xn--80aal9arbhf.xn--p1ai/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 172, "name": "Telegram: Contact @transgroup", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "About 🚘Подберем, проверим, оформим и доставим автомобиль из Китая в любую точку России ️ Прозрачная история автомобиля ️ Честные цены ️ Полное сопровождение сделки ️ Авто в наличии и под заказНаш втор", "directions": ["Не указано"], "tags": ["В наличии"], "telegram": "transgroup", "phone": "-", "site": "https://telegroups.org/channels/@transgroup_auto", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/autocomjapanofficial", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://telegroups.org/channels/@transgroup_auto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 174, "name": "Auto Fact Import", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Подбор и доставка авто из Кореи, Китая, Германии. mailto:afzakazauto@mail.ru. Телеграм для консультации и заказа @AF_Import Георгий. If you have Telegram, you can view and join Auto Fact Import right", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "autofact_import", "phone": "-", "site": "http://afpodbor.ru", "manager": "-", "region": "Россия", "featured": false, "avatar": "AUT", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/auto_fact/231507802355/reviews/", "google": "", "gis2": "https://2gis.ru/spb/firm/70000001065566107/tab/reviews", "instagram": "", "vk": "https://vk.com/public211546645", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/channel/UCodhSHGNBH0YgNvS7K11Asg", "rutube": "", "whatsapp": "https://wa.me/79950908305", "tgcontact": "", "onboarded": false, "link": "http://afpodbor.ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 175, "name": "Альта-Софт", "rating": 4.5, "reviews": 0, "years": 30, "delivered": "-", "description": "Эксперт предупредил, что дешёвая цена японского авто на аукционе не гарантирует выгодного ввоза в Россию из‑за высоких пошлин и логистических расходов. Таможенные программы компании Альта-Софт +7 (495", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "alta_soft", "phone": "74959959555", "site": "https://www.alta.ru/external_news/130735/", "manager": "-", "region": "Россия", "featured": false, "avatar": "АЛЬ", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/alta_soft/1317862006/", "google": "", "gis2": "https://2gis.ru/moscow/firm/4504127915379134/tab/reviews", "instagram": "", "vk": "https://vk.com/alta.soft", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/c/AltaSoftMsk", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://www.alta.ru/external_news/130735/", "egrulVerified": true, "egrulYear": "1996", "reviewsList": [], "city": null}, {"id": 176, "name": "Автомобили на заказ по параллельному импорту в Казани", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Кредитование Страхование Корпоративным клиентам Параллельный импорт Онлайн оценка вашего авто Комиссионная продажа", "directions": ["Не указано"], "tags": ["Параллельный импорт"], "telegram": "", "phone": "78432303030", "site": "https://kanavto.ru/parallel-import/", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/kan_avto", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/id1657244982_bot", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79632303030", "tgcontact": "", "onboarded": false, "link": "https://kanavto.ru/parallel-import/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 177, "name": "Avtomarket.Org", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Подбор авто. Подберём автомобиль по вашим параметрам из лучших предложений Европы. Проверка и осмотр.Импорт премиальных автомобилей из Европы с полным сопровождением сделки.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "-", "site": "https://avtomarket.org/", "manager": "-", "region": "Россия", "featured": false, "avatar": "AVT", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://avtomarket.org/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 178, "name": "Companies.Rbc", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Лента публикаций Все. Выездная проверка автомобиля перед покупкой.Что проверить в авто на выездном осмотре и СТО. Какие решения можно принять рядом с автомобилем. Машину осматривают чистой, при хороше", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "companiesrbc", "phone": "-", "site": "https://companies.rbc.ru/news/OvWM16kLTL/vyiezdnaya-proverka-avtomobilya-pered-pokupkoj-kogda-ona-ratsionalnee-sto/", "manager": "-", "region": "Россия", "featured": false, "avatar": "COM", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/rbk_kompanii/19462992826/", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://companies.rbc.ru/news/OvWM16kLTL/vyiezdnaya-proverka-avtomobilya-pered-pokupkoj-kogda-ona-ratsionalnee-sto/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 179, "name": "Nomerogram", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Что покажет проверка авто по госномеру. Проведя проверку авто по номеру с помощью Номерограм, потенциальный покупатель автомобиля увидит фотографии машины из объявлений о продаже, Интернета и социальн", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "839809267-18", "site": "https://www.nomerogram.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "NOM", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/nomerogram", "avito": "", "drom": "https://vin.drom.ru/proverka/nomerogram/", "autoru": "", "max": "", "youtube": "https://www.youtube.com/channel/UCUjZSX_5mDPi5RZ1VF3HHTw", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://www.nomerogram.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 180, "name": "Автомобили из Кореи под заказ в Новосибирске", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Автомобили из Кореи в наличии и под заказ. Подберём автомобиль по бюджету, году выпуска, пробегу и комплектации с проверкой истории и состояния.", "directions": ["Не указано"], "tags": ["В наличии"], "telegram": "", "phone": "78583482902", "site": "https://gepard-s.ru/content/avtomobili-iz-korei", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "http://wa.me/79137560970", "tgcontact": "", "onboarded": false, "link": "https://gepard-s.ru/content/avtomobili-iz-korei", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 181, "name": "Lega Auto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Привоз авто из Кореи и Китая «под ключ»: расчёт стоимости, проверка перед покупкой, растаможка и оформление, юридическая чистота, доставка собственными автовозами по России.", "directions": ["Корея", "Китай"], "tags": ["Под ключ", "Своя доставка"], "telegram": "LegaAuto", "phone": "+7 (928) 229-96-26", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "LEG", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/legauto", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://youtube.com/@ZakazLegaAuto", "rutube": "", "whatsapp": "", "tgcontact": "Kan080", "onboarded": false, "link": "https://t.me/LegaAuto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 182, "name": "MR. WEY", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "Прямой агент и экспортёр авто из Китая в Россию: поиск, подбор, проверка (фото и видео до выкупа), покупка, экспорт и доставка. Новые автомобили и с пробегом, работа по договору.", "directions": ["Китай"], "tags": ["Под заказ", "Проверка авто", "Полное сопровождение"], "telegram": "mr_wey", "phone": "+7 (995) 108-86-11", "site": "https://mrwey.ru", "manager": "-", "region": "Россия", "featured": false, "avatar": "MR.", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79951088611", "tgcontact": "misterwey", "onboarded": false, "link": "https://mrwey.ru", "egrulVerified": true, "egrulYear": "2021", "reviewsList": [], "city": null}, {"id": 184, "name": "Japanexpert", "rating": 4.5, "reviews": 0, "years": 19, "delivered": "-", "description": "Онлайн-аукционы Японии (USS, TAA, ARAI, CAA, Honda, AUCNET, JU, NAA, LUM): цены, аукционные листы и фото.", "directions": ["Япония"], "tags": ["Аукционы"], "telegram": "", "phone": "#ERROR!", "site": "https://japanexpert.ru/auction/", "manager": "-", "region": "Россия", "featured": false, "avatar": "JAP", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/id2540284880_biz", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://japanexpert.ru/auction/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 186, "name": "YUS-AVTO", "rating": 4.5, "reviews": 0, "years": 4, "delivered": "-", "description": "Подбираем автомобиль под заданный вами бюджет и предлагаем несколько оптимальных вариантов. Проверяем историю, пробег, участие в ДТП и техническое состояние перед покупкой.", "directions": ["Европа", "Китай", "Корея", "США", "ОАЭ"], "tags": ["Под заказ", "Проверка авто", "Полное сопровождение"], "telegram": "YUS_AVTO", "phone": "#ERROR!", "site": "https://yus-avto.ru/", "manager": "-", "region": "Москва", "featured": false, "avatar": "YUS", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "YUS_AVTO", "onboarded": false, "link": "https://yus-avto.ru/", "egrulVerified": true, "egrulYear": "2022", "reviewsList": [], "city": "Москва"}, {"id": 187, "name": "Заказ Авто Плюс", "rating": 4.5, "reviews": 0, "years": 20, "delivered": "-", "description": "Авто под заказ из США, Европы, ОАЭ, Кореи, Китая и Канады: подбор, покупка, доставка и растаможка под ключ. Работают с 2006 года, доставка в Москву, по России и в Казахстан.", "directions": ["США", "Европа", "ОАЭ", "Корея", "Китай"], "tags": ["Под ключ", "Растаможка"], "telegram": "autoVplus777", "phone": "#ERROR!", "site": "https://zakazautovplus.ru/", "manager": "-", "region": "Москва", "featured": false, "avatar": "ЗАК", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/zakazautovplus", "vk": "https://vk.com/autovplus", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@autovplus", "rutube": "", "whatsapp": "https://wa.me/79031812250", "tgcontact": "", "onboarded": false, "link": "https://zakazautovplus.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Москва"}, {"id": 188, "name": "idautos", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Привозят автомобили из Китая, Кореи и Японии «под ключ»: подбор, проверка, растаможка и доставка.", "directions": ["Китай", "Корея", "Япония"], "tags": ["Под ключ", "Растаможка"], "telegram": "idautos", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "IDA", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/idautos", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 190, "name": "zaiceVAvto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Авто под заказ из Кореи, Японии и Китая: экономия от 300 000 ₽, доставка 20–45 дней, бесплатный расчёт, охраняемая стоянка. Допуслуги: продажа авто, предпродажная подготовка, покраска.", "directions": ["Корея", "Япония", "Китай"], "tags": ["Импорт авто"], "telegram": "zaiceVAvto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "ZAI", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "https://auto.drom.ru/dealer333913/", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/zaiceVAvto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 191, "name": "antaresavto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Привозят авто из Японии, Кореи и Китая: полное сопровождение от покупки до доставки, договор, гарантии, экономия до 30% от рыночной цены.", "directions": ["Япония", "Корея", "Китай"], "tags": ["Импорт авто"], "telegram": "antaresavto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "ANT", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/antaresauto", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/antaresavto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 193, "name": "mgk_auto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Компания по привозу автомобилей из Китая, Кореи и ОАЭ Юридическая чистота, отчет на каждом этапе доставки авто!", "directions": ["ОАЭ"], "tags": ["Импорт авто"], "telegram": "mgk_auto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "MGK", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "https://auto.drom.ru/dealer342008/", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/mgk_auto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 194, "name": "MYCAR", "rating": 4.5, "reviews": 0, "years": 6, "delivered": "-", "description": "Авто и мотоциклы с аукционов Японии, Кореи и Китая под заказ: лоты с ценой под ключ, договор онлайн, доставка по России. MYCAR, Владивосток, с 2020 года.", "directions": ["Не указано"], "tags": ["Под ключ", "Аукционы"], "telegram": "", "phone": "7-800-100-03-94", "site": "https://mycarjp.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "MYC", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/mycarjp", "avito": "", "drom": "https://auto.drom.ru/dealer156073/", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@MyCarJP", "rutube": "", "whatsapp": "https://wa.me/79397799090", "tgcontact": "", "onboarded": false, "link": "https://mycarjp.ru/", "egrulVerified": true, "egrulYear": "2020", "reviewsList": [], "city": "Владивосток"}, {"id": 195, "name": "ДжапанТрек", "rating": 4.5, "reviews": 0, "years": 16, "delivered": "-", "description": "Japan Trek — авто из Японии под заказ с полным сопровождением. Более 20 лет опыта, прямой доступ к аукционам Японии, Кореи и Китая, фиксированная стоимость, доставка по России.", "directions": ["Япония"], "tags": ["Аукционы"], "telegram": "", "phone": "7 902 050-80-00", "site": "https://www.japantrek.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "ДЖА", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/japantrek.ru", "vk": "https://vk.com/japan_trek", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@japantrekauto", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://www.japantrek.ru/", "egrulVerified": true, "egrulYear": "2022", "reviewsList": [], "city": null}, {"id": 196, "name": "Japautobuy", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Покупка автомобилей из Китая, Кореи, Канады и с аукционов Японии под заказ с доставкой в любой город РФ. Полная пошлина без скрытых платежей. Юридическое сопровождение. Авто со всего мира «под ключ» в", "directions": ["Не указано"], "tags": ["Под ключ", "Аукционы"], "telegram": "japautobuy_sales1", "phone": "-", "site": "https://japautobuy.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "JAP", "color": "av-gray", "yandex": "", "google": "", "gis2": "https://2gis.ru/blagoveshensk/firm/70000001036013772/tab/info", "instagram": "", "vk": "https://vk.ru/public210923550", "avito": "", "drom": "", "autoru": "", "max": "http://max.ru/japautobuy", "youtube": "https://youtube.com/channel/UCD0QnWM8IUltoX5Qi-GswLg", "rutube": "", "whatsapp": "https://wa.me/79244431335", "tgcontact": "", "onboarded": false, "link": "https://japautobuy.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 197, "name": "AutoLine", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "AutoLine — импорт авто из Японии, Кореи и Китая. Аукционы онлайн, статистика продаж, калькулятор доставки, полный сервис под ключ.", "directions": ["Не указано"], "tags": ["Под ключ", "Аукционы"], "telegram": "", "phone": "7-800-700-39-01", "site": "https://www.al-import.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "AUT", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/autoline/221866297034/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/autoline", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://www.al-import.ru/", "egrulVerified": true, "egrulYear": "2025", "reviewsList": [], "city": null}, {"id": 198, "name": "vezy_auto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Подбираем и привозим проверенные авто из-за рубежа 'под ключ' 🚗 • Работаем строго по договору • Полный фото- и видеоотчет на каждом этапе • Прозрачный расчет без скрытых комиссий Рассчитать стоимость", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "vezy_auto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "VEZ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/vezy_auto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 199, "name": "Авточекер", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Проверка перед покупкой — в вашем мессенджере Открыть Telegram-бота Открыть бота в МАКС 129 ₽ за отчёт · без подписки", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "70400094443", "site": "https://aboutauto.tech/bot/", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/avtocheker/138015661996/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/se13476606_1_bot", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79779475039", "tgcontact": "", "onboarded": false, "link": "https://aboutauto.tech/bot/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 201, "name": "iNOavto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Выкуп/продажа авто на иностранном учете , в запрете, в залоге, без документов! Первые цены по всей 🇷🇺 Каждый день новый авто! Помощь в продаже! • На всех Японцев скидка 50% в канале! • Связаться - @iN", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "iNOavto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "INO", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/iNOavto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 202, "name": "autoleg_ru", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Автомобили под заказ. Регистрация транспортных средств на территории Российской Федерации. Работаем быстро и качественно. ЭПТС, СБКТС, ЭПСМ, НАМИ. Растаможка ПОД КЛЮЧ Таможенная очистка Прием заявок:", "directions": ["Не указано"], "tags": ["Под ключ", "Растаможка"], "telegram": "autoleg_ru", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "AUT", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/autoleg_ru", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 204, "name": "transgroup_auto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "🚘Подберем, проверим, оформим и доставим автомобиль из Китая в любую точку России ️ Прозрачная история автомобиля ️ Честные цены ️ Полное сопровождение сделки ️ Авто в наличии и под заказ Наш второй ка", "directions": ["Не указано"], "tags": ["В наличии"], "telegram": "transgroup_auto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TRA", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/transgroup_auto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 206, "name": "+1 AUTO | авто под заказ из Китая, Кореи,ОАЭ и США", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "+1 AUTO | авто под заказ из Китая, Кореи,ОАЭ и США — Telegram channel with 535 subscribers. The channel provides information on ordering automobiles from China, South Korea, and the United Arab Emirat", "directions": ["Китай", "Корея", "США", "ОАЭ"], "tags": ["Импорт авто"], "telegram": "", "phone": "-", "site": "https://www.telegram-groups.com/al-imarat-telegram-channels/listing/939a079027ab/", "manager": "-", "region": "Россия", "featured": false, "avatar": "+1", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://www.telegram-groups.com/al-imarat-telegram-channels/listing/939a079027ab/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 207, "name": "Avtoprigon.com", "rating": 4.5, "reviews": 0, "years": 15, "delivered": "-", "description": "15 лет в автобизнесе! Авто под заказ из Кореи, Китая, Японии, США, ОАЭ и Европы Подберём и привезём автомобиль под ключ: проверка перед покупкой, таможенное оформление, доставка до вашего города и фик", "directions": ["США", "ОАЭ"], "tags": ["Под ключ"], "telegram": "", "phone": "79141920599", "site": "https://www.avtoprigon.com/", "manager": "-", "region": "Россия", "featured": false, "avatar": "AVT", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79141920599", "tgcontact": "", "onboarded": false, "link": "https://www.avtoprigon.com/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 208, "name": "lovecarmoscow", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Новые автомобили в наличии и под заказ. Прямая поставка без посредников. Полное сопровождение сделки. Наш сайт: https://lovecarauto.ru 📍Адрес: Москва, ул. Ташкентская, 28с1 ☎️ +7 (929)999-53-59", "directions": ["Не указано"], "tags": ["В наличии", "Без посредников"], "telegram": "lovecarmoscow", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "LOV", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/lovecarmoscow", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Москва"}, {"id": 209, "name": "BMB_RF", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "🚘 АВТО ПО ВСЕЙ РОССИИ Продажа • Покупка • Обмен 🌍 Авто под заказ из любой страны 📄 Оформление всех документов 🤝 Полное сопровождение сделки 📌 Размещение авто — БЕСПЛАТНО 📩 По вопросам: @BMB_RF", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "BMB_RF", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "BMB", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/BMB_RF", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 211, "name": "manage160", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Подбор авто из Китая, Кореи, Японии и Европы под ключ. до 160 л.с., чтобы не переплачивать утильсбор. В канале: Реальные кейсы Разборы Проверки авто Подобрать автомобиль под ваш бюджет - @manage160", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "manage160", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "MAN", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/manage160", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 212, "name": "684 отзыва", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Положительные и отрицательные отзывы об организации Автолидер (автосалон) по адресу: Москва, Варшавское шоссе, 91", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "-", "site": "https://www.spr.ru/moskva/avtosaloni-avtotsentri/reviews/avtolider-4635901.html", "manager": "-", "region": "Россия", "featured": false, "avatar": "684", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/spr_ru", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://www.spr.ru/moskva/avtosaloni-avtotsentri/reviews/avtolider-4635901.html", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Москва"}, {"id": 214, "name": "autodelll", "rating": 4.5, "reviews": 0, "years": 10, "delivered": "-", "description": "Пригон автомобилей из Европы под ключ 🚗 Найдём и доставим авто под ваш запрос 🌍 Работаем напрямую с Европой, без посредников 📆 На рынке с 2016 года 📍 Сотни довольных клиентов по всей территории РФ и Р", "directions": ["Не указано"], "tags": ["Под ключ", "Без посредников"], "telegram": "autodelll", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "AUT", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/autodelll", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 215, "name": "Autodelo_Motors", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Надёжные авто под ключ из Кореи, Японии,Китая,ОАЭ и Европы - доставляем по всей России! ️Выгода до 50% ️Автосалоны с авто в наличии ️Своя логистическая компания Заказ авто: 👉 +7 (927) 580 87-12 Подроб", "directions": ["ОАЭ"], "tags": ["Под ключ", "В наличии"], "telegram": "Autodelo_Motors", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "AUT", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/Autodelo_Motors", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 217, "name": "VINEO", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "VINEO — маркетплейс параллельного импорта авто, мото и спецтехники в Россию: проверенные поставщики, честные цены в рублях и безопасная сделка через гаранта.", "directions": ["Не указано"], "tags": ["Параллельный импорт"], "telegram": "", "phone": "7 916 686-00-00", "site": "https://vineoimport.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "VIN", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/vineolife", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://vineoimport.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 218, "name": "automarket", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "🔍Чат для поиска автозапчастей. 🤖 t.me/AutoMarketsBot ®️ Для более удобного пользования группами ...", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "automarket", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "AUT", "color": "av-gray", "yandex": "https://yandex.ru/maps/org/automarket/1204339311/reviews/", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.ru/automarket_180", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79255896602", "tgcontact": "", "onboarded": false, "link": "https://t.me/automarket", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 220, "name": "dss_auto", "rating": 4.5, "reviews": 0, "years": 8, "delivered": "-", "description": "DSS Group – выездная диагностика, подбор «под ключ» новых и авто с пробегом в 39 городах РФ Импорт авто из Китая, Кореи, Европы > 110 000 подобранных авто с 2018 года Тел: +7(931)255-60-11 Сайт: https", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "dss_auto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "DSS", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/dss_auto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 221, "name": "stage_avto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "🏆 1000+ успешно пригнанных авто 🔍 Подбор под бюджет и задачи 📄 Проверка истории и пробега 🛠 Осмотр и диагностика 🤝 Полное сопровождение сделки View in Telegram Preview channel If you have Telegram, yo", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "stage_avto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "STA", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/stage_avto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 223, "name": "foxavto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Все о честной покупке авто Напрямую из Кореи, США, Китая, Японии, ОАЭ без посредников и переплат. Участвуем в аукционах. Показываем цены, объясняем процесс и помогаем экономить ваши средства. 📲8 (900)", "directions": ["США", "ОАЭ"], "tags": ["Аукционы", "Без посредников"], "telegram": "foxavto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "FOX", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/foxavto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 225, "name": "japanstart - Автомобили из Японии, Кореи и Китая", "rating": 4.5, "reviews": 0, "years": 16, "delivered": "-", "description": "Компания Japanstart.ru — автомобили и спецтехника с аукционов Японии, Кореи, США. Запчасти для авто, катера и яхты, аукционы Yahoo!", "directions": ["Япония", "США"], "tags": ["Аукционы"], "telegram": "", "phone": "74232405405", "site": "https://japanstart.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "JAP", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "https://forum.drom.ru/arc/japanstart-ru-881099", "autoru": "", "max": "https://max.ru/id2538110974_biz", "youtube": "", "rutube": "", "whatsapp": "https://wa.me/79046299191", "tgcontact": "japanstartru", "onboarded": false, "link": "https://japanstart.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 227, "name": "auto_zakaz25", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Авто из Японии, Кореи и Китая под заказ! Сайт - autozakaz.ru Поделиться каналом с другом https://t.me/+8wC9jYHaczg3Y2Iy Бот для обратной связи и отслеживания вашего автомобиля: https://t.me/logistAZbo", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "auto_zakaz25", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "AUT", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/auto_zakaz25", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 229, "name": "tusen", "rating": 4.5, "reviews": 0, "years": 12, "delivered": "-", "description": "Привозим новые и б/у авто из Китая без дилерских накруток. 12 лет в бизнесе. Полный контроль и отчеты на каждом шаге. ♻️ Доступен Трейд-Ин (сдали старую — забрали новую). 👇 Написать для бесплатного ра", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "tusen", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TUS", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/tusen", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 230, "name": "Проверка истории автомобиля -", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "Telegram-бот для проверки истории автомобиля – это быстрый и удобный способ узнать всю правду о машине перед покупкой. Наш сервис анализирует авто по 22+ параметрам и выдает полный отчет за 90 секунд", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "-", "site": "https://carxinfobot.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "ПРО", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.ru/@yulyami93-proverka-istorii-avtomobilya", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "CarXinfo_bot", "onboarded": false, "link": "https://carxinfobot.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 232, "name": "Fayaz_ZagranAuto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Возим автомобили из Китая🇨🇳, Америки🇺🇸, Кореи🇰🇷 и Европа🇪🇺 — Под заказ и в наличии; — Новые и с пробегом; — Без посредников и «серых схем» Полное сопровождение сделки За расчетом сюда 👉 @Fayaz_ZagranA", "directions": ["Европа"], "tags": ["В наличии", "Без посредников"], "telegram": "Fayaz_ZagranAuto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "FAY", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/Fayaz_ZagranAuto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 233, "name": "Kimuracars", "rating": 4.5, "reviews": 0, "years": 30, "delivered": "-", "description": "Добро пожаловать на сайт по продаже авто с аукционов Японии, а так же из Кореи и Китая, где вы можете узнать всю подробную информацию о деятельности компании \"Kimura\" и способах покупки авто без ...", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "", "phone": "78005505064", "site": "https://kimuracars.com/", "manager": "-", "region": "Россия", "featured": false, "avatar": "KIM", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://kimuracars.com/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 235, "name": "Telegram: View @carblank", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "CarBlank / импорт авто · 682 subscribers · Помощь при покупке автомобилей. If you have Telegram, you can view and join CarBlank / импорт авто right…", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "carblank", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/carblank", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 236, "name": "Telegram: View @impocars_dv", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "▪️Импорт авто по лучшим ценам ▪️Под заказ экономия до 1 млн. ₽ ▪️Авто в наличии в Москве ▪️Insta: @impocars_dv 📍Москва | +7 964 441-0-441 📍Уссурийск…", "directions": ["Не указано"], "tags": ["В наличии"], "telegram": "impocars_dv", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/impocars_dv", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Москва"}, {"id": 237, "name": "Telegram: View @ImportAuto60", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Импорт Авто 60 · 18 250 subscribers · Автомобили из Европы в г. Псков. Автомобили из Европы в г.Псков. РЕКЛАМА ЗАПРЕЩЕНА!", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "ImportAuto60", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/ImportAuto60", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 238, "name": "Vega Import", "rating": 4.5, "reviews": 0, "years": 22, "delivered": "-", "description": "Новые и б/у авто европейских, японских, корейских и американских брендов с доставкой 30 дней", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "7-6633363730", "site": "https://vegaimport.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "VEG", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/vega_auto_import", "vk": "https://vk.com/club155399739", "avito": "https://www.avito.ru/brands/i366538507", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/@vegaimport", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://vegaimport.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 240, "name": "Telegram: View @avtoimport_russia", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "You can view and join @avtoimport_russia right away. If you have Telegram, you can view and join АВТОИМПОРТ right away.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "avtoimport_russia", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/avtoimport_russia", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 242, "name": "@jagerauto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Авто под заказ с аукционов Японии, Южной Кореи, Китая, США. Доставка в любой город РФ. Узнать цену под заказ пишите - @kvmarii +79841966556 +79139383788 +79529103000 https://jagerauto.ru/ https://max.", "directions": ["США"], "tags": ["Аукционы"], "telegram": "jagerauto", "phone": "79841966556", "site": "https://telegram.im/@jagerauto", "manager": "-", "region": "Россия", "featured": false, "avatar": "@JA", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/channel_jagerauto", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://telegram.im/@jagerauto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 243, "name": "Telegram: View @vseautotut", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "…/ ЯПОНИЯ • Только честные автомобили с проверенной историей. • Trade-in • Продажа • Реализация • Подбор. • Сопровождение сделки, помощь с кредитом.", "directions": ["Япония"], "tags": ["Импорт авто"], "telegram": "vseautotut", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/vseautotut", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 245, "name": "Белый импорт", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Автомобили из Китая под ключ Подберём и проверим авто, оформим ввоз и доставим в ваш город.", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "", "phone": "-", "site": "https://beliiimport.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "БЕЛ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.ru/meauto_whiteimport", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://beliiimport.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 246, "name": "qwentoAuto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "🚗 Машины под заказ из Японии, Кореи, ОАЭ,США 🔥 Полное сопровождение → под ключ ️ Видео и фото отчёты ️ Доставка + растаможка ️ Гарантия прозрачности сделки ️ Работаю официально, по договору Пиши: подб", "directions": ["США", "ОАЭ"], "tags": ["Под ключ", "Растаможка"], "telegram": "qwentoAuto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "QWE", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/qwentoAuto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 248, "name": "Telemetr", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "@alex_avto24 🔥Авто под ключ от 1 до 35 млн 🇰🇷🇨🇳🇯🇵 и из наличия | гарантия 1 год 🚘 Lixiang | тест-драйв и аренда в Красноярске 🔑Продадим ваш авто выгодно | трейд-ин 💳Займ без%, кредит, НДС, лизинг", "directions": ["Не указано"], "tags": ["Под ключ", "В наличии"], "telegram": "alex_avto24", "phone": "76386489927", "site": "https://telemetr.me/content/alex_avto24", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://m.vk.ru/telemetr_me", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://telemetr.me/content/alex_avto24", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Красноярск"}, {"id": 250, "name": "АВТО, МОТО ИЗ США ПОД ЗАКАЗ", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "…АВТО ИЗ США, Китая, ЕС, ОАЭ, ЮК ПОД ЗАКАЗ (@westmotors.by) on Instagram: \"Подбор и доставка из США,Европы,Китая,Кореи,Канады,ОАЭ Офисы: Минск|Гомель…", "directions": ["США", "ОАЭ"], "tags": ["Импорт авто"], "telegram": "westmotors", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/westmotors", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Минск"}, {"id": 251, "name": "autopartner_channel", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Поможем привезти автомобиль из Кореи, Китая, Японии 🚘 Авто без пробега 🇷🇺 Доставим в любой регион РФ 💴 Поможем с экономить до 20% 📑 Работаем по договору 🤝 Полное сопровождение сделки www.autopartner.p", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "autopartner_channel", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "AUT", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/autopartner_channel", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 252, "name": "okulov_auto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Подбор и привоз автомобилей и мотоциклов с полным сопровождением из Южной Кореи, Японии, Китая, Германии, США, Канады Подбор и проверка автомобилей в Москве, МО и Санкт-Петербурге Помощь в продаже ваш", "directions": ["США"], "tags": ["Импорт авто"], "telegram": "okulov_auto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "OKU", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/okulov_auto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Санкт-Петербург"}, {"id": 254, "name": "Telegram: View @rastamozhkaavto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Растаможка Авто · 588 members, 39 online · ⭐Добро пожаловать в глобальный чат Растаможка на авто льготы и помощь : Беларусь , Россия , Литва , Польша…", "directions": ["Не указано"], "tags": ["Растаможка"], "telegram": "rastamozhkaavto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/rastamozhkaavto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 256, "name": "autogidexpertnsk", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "#Авто подбор и диагностика автомобилей перед покупкой . РФ. Заказ автомобилей в Японии,Южной Кореи, Китае без посредников 💼 Все Про Авто 24/7 Любой вопрос под 🔑 ☎️ 8- 993-007-14-34 #автоподбор #диагно", "directions": ["Не указано"], "tags": ["Без посредников"], "telegram": "autogidexpertnsk", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "AUT", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/autogidexpertnsk", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 257, "name": "AmericanAuto01", "rating": 4.5, "reviews": 0, "years": 10, "delivered": "-", "description": "• Авто в наличии/заказ из США, Европы. Работаем более 10 лет; • Дешевле купить авто \"в пути ...", "directions": ["США"], "tags": ["В наличии"], "telegram": "AmericanAuto01", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "AME", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/AmericanAuto01", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 259, "name": "Telegram: View @BroAutoRF", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Авто из Кореи , Китая и Японии под заказ , без посредников и переплат Привезем автомобиль до -30% выгоднее, чем в автосалонах РФ ...", "directions": ["Не указано"], "tags": ["Без посредников"], "telegram": "BroAutoRF", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/BroAutoRF", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 260, "name": "Telegram: View @auto_zakaz25", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "· Авто из Японии, Кореи и Китая под заказ! If you have Telegram, you can view and join АВТОЗАКАЗ.РУ right away.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "auto_zakaz25", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/auto_zakaz25", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 261, "name": "AutoTrustGroup", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Пригон авто из Европы под заказ! Подбор • Проверка • Доставка под ключ! Фото/видео отчёты на каждом этапе! Честно и прозрачно до получения авто! Менеджер Анастасия — в личные сообщения!", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "AutoTrustGroup", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "AUT", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/AutoTrustGroup", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 263, "name": "ildar_auto_podbor", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Официальный канал Ильдар Авто-подбор 🕵Проверяем по 105 параметрам 🤝Даем гарантию тех. и юр. чистоты 📞 8 (800) 775-37-96 8 (963) 656-16-16 (WhatsApp) Сайт https://podbor.org/?utm_source=telegram&utm_me", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "ildar_auto_podbor", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "ILD", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/ildar_auto_podbor", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 265, "name": "АВТО ЗАКАЗ ВЛ Авто в наличии и под заказ", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Работаем без посредников! Отправка авто по всей России тел: 89242636070", "directions": ["Не указано"], "tags": ["В наличии", "Без посредников"], "telegram": "", "phone": "89242636070", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "АВТ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "#", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 267, "name": "Онлайн аукционы авто из Японии на русском", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Купить авто из Японии на онлайн-аукционе без регистрации. Интерфейс на русском, цены в рублях, удобный поиск по марке, модели и году выпуска. Прямой доступ к торгам через Владдилер.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "", "phone": "79294205500", "site": "https://vladdiler.ru/auktsiony/", "manager": "-", "region": "Россия", "featured": false, "avatar": "ОНЛ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/vladdiler", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/id253911434936_biz", "youtube": "https://www.youtube.com/channel/UCzdX8wmhP-jdhWF297RqQPQ", "rutube": "https://rutube.ru/channel/30520678", "whatsapp": "https://wa.me/79502932325", "tgcontact": "VLADDILLER25", "onboarded": false, "link": "https://vladdiler.ru/auktsiony/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 268, "name": "Саха Джапан", "rating": 4.5, "reviews": 0, "years": 3, "delivered": "-", "description": "Прямые поставки авто с аукционов Японии, Кореи и Китая. Честный подбор без скрытых платежей. Прозрачность сделки на всех этапах. Закажите автомобиль под ключ в «Саха Джапан».", "directions": ["Не указано"], "tags": ["Под ключ", "Аукционы"], "telegram": "", "phone": "77433101425", "site": "https://sakhajapan.ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "САХ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/sakha_japan", "avito": "", "drom": "", "autoru": "", "max": "https://max.ru/id142901215691_bot", "youtube": "https://www.youtube.com/@sakhajapan", "rutube": "https://rutube.ru/channel/51201728", "whatsapp": "https://wa.me/79024831865", "tgcontact": "sakha_japan_bot", "onboarded": false, "link": "https://sakhajapan.ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 269, "name": "Adojapan", "rating": 4.5, "reviews": 0, "years": 5, "delivered": "-", "description": "5 hours ago · Продажа автомобилей с японских аукционов. Доставка по России.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "", "phone": "79396775131", "site": "https://adojapan.ru/auctions/", "manager": "-", "region": "Россия", "featured": false, "avatar": "ADO", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "https://www.instagram.com/adojapan", "vk": "https://vk.com/adojapan", "avito": "", "drom": "https://auto.drom.ru/dealer307015/", "autoru": "", "max": "https://max.ru/id753601977580_biz", "youtube": "https://www.youtube.com/@Adojapan", "rutube": "https://rutube.ru/channel/25886031", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://adojapan.ru/auctions/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 270, "name": "Sumotori", "rating": 4.5, "reviews": 0, "years": 20, "delivered": "-", "description": "Бесплатное хранение авто в Японии до 4 месяцев, технический осмотр, фото- и видеоотчеты. Репутация и надёжность 20 лет опыта в экспорте из Японии. Более 2 000 автомобилей ежемесячно.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "81525264180", "site": "https://auction.sumotori.jp/", "manager": "-", "region": "Россия", "featured": false, "avatar": "SUM", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/sumotori", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://auction.sumotori.jp/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 271, "name": "GROMOV IMPORT", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Полный цикл импорта автомобилей: подбор, таможенное оформление, доставка. Прозрачный расчет, честный сервис и выгода до 30%. Доставка из Европы, Китая и Кореи.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "-", "site": "https://www.gromov-import.com/", "manager": "-", "region": "Россия", "featured": false, "avatar": "GRO", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.ru/gfba.gromov", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://www.gromov-import.com/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 272, "name": "Getvineye", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "VinEye — Telegram-бот для проверки подержанного авто по VIN: что за машина, записи аукционов и ДТП, пробег, отзывные кампании, перевод документов. Частный сервис, не связан с госорганами.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "", "phone": "84760627371", "site": "https://getvineye.com/ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "GET", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "vineyebot", "onboarded": false, "link": "https://getvineye.com/ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 274, "name": "Telegram: View @digitalauto125", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Digital Auto · 86 subscribers · Авто из Китая без посредников и переплат! If you have Telegram, you can view and join Digital Auto right away.", "directions": ["Не указано"], "tags": ["Без посредников"], "telegram": "digitalauto125", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/digitalauto125", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 276, "name": "Как проверить авто через Telegram-бот: пошаговая инструкция 2026", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Откройте Telegram и найдите бота по имени @avtocod_bot (или перейдите по ссылке). Нажмите Start. В главном меню выберите опцию Проверить автомобиль.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "avtocod_bot", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "КАК", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/avtocod_bot", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 277, "name": "Проверка авто по VIN", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Проверка авто по VIN (@vroomauto): 98 подписчиков. Онлайн проверка авто перед покупкой Рекомендации при осмотре авто Проверка авто по VIN (ВИН) коду…", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "vroomauto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "ПРО", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/vroomauto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 279, "name": "Пригон Авто из… (@autoprigone)", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "⚙️ Коробка: Автоматическая 💰 Цена под ключ: 1.130.000 ₽ 📲 WhatsApp 📞 Telegram ☎️ MAX 👉Мы в MAX👈В стоимость входит: • 📄 Таможенное оформление и растаможка • ♻️ Утиль сбор • 🚛 Доставка автовозом по ...", "directions": ["Не указано"], "tags": ["Под ключ", "Растаможка"], "telegram": "autoprigone", "phone": "-", "site": "https://tg.me/autoprigone", "manager": "-", "region": "Россия", "featured": false, "avatar": "ПРИ", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.ru/avtoimoto77", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://tg.me/autoprigone", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 280, "name": "Workzilla", "rating": 4.5, "reviews": 0, "years": 17, "delivered": "-", "description": "Проверка авто в Телеграм поможет избежать рисков и купить машину без сюрпризов. Заказывайте у профи на Workzilla — быстро и безопасно!", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "", "phone": "74638415315", "site": "https://work-zilla.com/promo/telegram/check-car-in-telegram", "manager": "-", "region": "Россия", "featured": false, "avatar": "WOR", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "https://vk.com/workzillacom", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "https://www.youtube.com/channel/UC_DuHYfhlGrAQbu5PYL7XhQ", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://work-zilla.com/promo/telegram/check-car-in-telegram", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 282, "name": "Ru.Intelegram.One", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Телеграм канал DSS Group импорт (@dss_export). Каталог телеграм каналов.", "directions": ["Не указано"], "tags": ["Импорт авто"], "telegram": "dss_export", "phone": "-", "site": "https://ru.intelegram.one/channel/dss_export", "manager": "-", "region": "Россия", "featured": false, "avatar": "RU.", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://ru.intelegram.one/channel/dss_export", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 284, "name": "lobashev_auto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Личный канал экспорта автомобилей Связь: @lobashevd Привезём автомобиль из Южной Кореи, Китая, Европы, Бишкека без посредников и в кратчайшие сроки. 📞 +7(988) 589-66-46 — Дмитрий 📍Принимаем заказы по", "directions": ["Не указано"], "tags": ["Без посредников"], "telegram": "lobashev_auto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "LOB", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/lobashev_auto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": "Бишкек"}, {"id": 285, "name": "Telegram: View @bestimportcar", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Авто из Кореи, Китая и других стран с гарантией и доставкой под ключ. В наличии и под заказ. Сроки доставки: от 7 до 30 дней.", "directions": ["Не указано"], "tags": ["Под ключ", "В наличии"], "telegram": "bestimportcar", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/bestimportcar", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 286, "name": "Telegram: Contact @okavto_podbor", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Ок-Авто Подбор | Авто из Южной Кореи/Китая/Европы ПОД КЛЮЧ с гарантией, Подбор РФ с 2017г КАНАЛ: https://t.me/okavtopodbor", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "okavto_podbor", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/okavto_podbor", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 288, "name": "Telegram: View @auctionafto", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Аукцион Авто · 40 315 subscribers · Выкуп авто с аукциона! Агентские услуги. Выкуп авто с аукциона! Агентские услуги. № заявления ркн: 6848926492", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "auctionafto", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "TEL", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/auctionafto", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 290, "name": "Японские автоаукционы и б/у автомобили из Японии", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Ставки на японских автоаукционах и экспорт б/у автомобилей из Японии с JUC Inc. Каталог авто и мото, комиссии и регистрация.", "directions": ["Не указано"], "tags": ["Аукционы"], "telegram": "", "phone": "81337565634", "site": "https://jp-auctions.com/ru/", "manager": "-", "region": "Россия", "featured": false, "avatar": "ЯПО", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://jp-auctions.com/ru/", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 291, "name": "DO AUTO | Пригон авто из ГРУЗИИ |…", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "Канал «DO AUTO | Пригон авто из ГРУЗИИ | Аукцион США И КАНАДА» в Telegram, 357 подписчиков. Подбор и доставка автомобилей под заказ из Грузии, США и…", "directions": ["США", "Канада"], "tags": ["Аукционы"], "telegram": "", "phone": "-", "site": "https://chatcrawler.app/v/DO_AUTO", "manager": "-", "region": "Россия", "featured": false, "avatar": "DO", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://chatcrawler.app/v/DO_AUTO", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}, {"id": 293, "name": "Aik_Tep", "rating": 4.5, "reviews": 0, "years": 1, "delivered": "-", "description": "По всем вопросам: @Aik_Tep 👈🏻 Импорт авто из Китая, Кореи и Японии под ключ 🚘 Привезли более 100 машин за последний год Отзывы: @AutoImportKrasnodar_otziv Работаем по всей России 🇷🇺", "directions": ["Не указано"], "tags": ["Под ключ"], "telegram": "Aik_Tep", "phone": "-", "site": "", "manager": "-", "region": "Россия", "featured": false, "avatar": "AIK", "color": "av-gray", "yandex": "", "google": "", "gis2": "", "instagram": "", "vk": "", "avito": "", "drom": "", "autoru": "", "max": "", "youtube": "", "rutube": "", "whatsapp": "", "tgcontact": "", "onboarded": false, "link": "https://t.me/Aik_Tep", "egrulVerified": false, "egrulYear": "", "reviewsList": [], "city": null}];

// Ранжирование карточек — 14.08.2026, по запросу пользователя (раньше
// порядок = порядок строк в Google Таблице, featured влиял только на
// бейдж, но не на позицию). Приоритет по убыванию:
// 1. featured (ручной буст, ставится точечно, например для новых/особо
//    проверенных компаний) — единственная всегда-featured сейчас MY Avto
//    (собственная компания владельца), поэтому она и остаётся первой.
// 2. онбордилась ли компания в Telegram-боте (нажала /start) — прямой
//    стимул для компаний: активнее в боте -> выше в каталоге, не только
//    приоритет в заявках.
// 3. подтверждена ли компания в ЕГРЮЛ (egrulVerified) — честный сигнал
//    доверия для покупателя.
// 4. "активность" — сколько площадок у компании реально заполнено (сайт,
//    соцсети, маркетплейсы, карты, наличие отзывов) — чем полнее профиль,
//    тем выше. Рейтинг (rating/reviews) сознательно НЕ используется как
//    сигнал сам по себе — у большинства компаний это ещё не проверенная
//    вручную заглушка 4.5/0, сортировка по нему была бы нечестной.
// Внутри одного уровня порядок стабилен (Array.sort в всех современных
// браузерах stable) — то есть без разницы по всем 4 пунктам компании
// остаются в том порядке, что и в таблице, как раньше.
function activityScore(c) {
  const site = c.site ? 1 : 0;
  const social = [c.telegram, c.tgcontact, c.whatsapp, c.vk, c.instagram].filter(Boolean).length;
  const marketplaces = [c.avito, c.drom, c.autoru].filter(Boolean).length;
  const maps = [c.yandex, c.google, c.gis2].filter(Boolean).length;
  const reviews = c.reviews > 0 ? 1 : 0;
  return site + social + marketplaces + maps + reviews;
}
function compareCompanies(a, b) {
  const af = a.featured ? 1 : 0, bf = b.featured ? 1 : 0;
  if (af !== bf) return bf - af;
  const ao = a.onboarded ? 1 : 0, bo = b.onboarded ? 1 : 0;
  if (ao !== bo) return bo - ao;
  const ae = a.egrulVerified ? 1 : 0, be = b.egrulVerified ? 1 : 0;
  if (ae !== be) return be - ae;
  return activityScore(b) - activityScore(a);
}

// T-14 (18.08.2026): true, если браузер явно просит экономить трафик
// (Data Saver / медленное 2G) — единственный случай, когда заменяем
// автоплей-видео на статичный кадр. navigator.connection есть не везде
// (Safari/iOS его не поддерживает вовсе) — там просто ведём себя как
// раньше, это осознанный фолбэк, а не баг.
function wantsLiteVideo() {
  const c = navigator.connection || navigator.webkitConnection || navigator.mozConnection;
  if (!c) return false;
  return !!c.saveData || /2g/.test(c.effectiveType || '');
}

// Пагинация каталога — 18.08.2026, по запросу пользователя: "нужна
// навигация пролистывания каталога для быстрого перемещения по каталогу".
// 109+ компаний одним бесконечным списком неудобно листать, особенно на
// мобильном. Разбито по PAGE_SIZE штук на страницу + номера страниц внизу
// (и продублированы вверху списка) — стандартный паттерн каталогов/
// маркетплейсов, привычнее, чем "показать ещё" или бесконечный скролл, и
// не требует IntersectionObserver. currentFilteredList хранит ПОЛНЫЙ
// отфильтрованный список (без среза по странице) — applyFilters()
// пересчитывает его и всегда возвращает на страницу 1 (иначе после смены
// фильтра можно было бы залипнуть на пустой странице 5 из 2).
let currentFilteredList = COMPANIES;
let currentPage = 1;
const PAGE_SIZE = 20;

function renderCompanies(list) {
  currentFilteredList = list;
  currentPage = 1;
  // 24.08.2026 (репорт пользователя: "не меняется цифра Компаний в
  // каталоге"): та цифра в верхней плашке статистики — общий размер
  // каталога, зашитый в HTML при сборке (update_site.py), она намеренно
  // не привязана к фильтрам. Здесь — отдельный счётчик прямо в заголовке
  // каталога, куда пользователя приводит автоскролл после фильтра (см.
  // filterDir() выше): "Найдено: N", только когда список ДЕЙСТВИТЕЛЬНО
  // сужен относительно полного каталога, иначе пусто — не дублировать
  // цифру из плашки статистики, когда фильтров нет.
  const countEl = document.getElementById('resultsCount');
  if (countEl) countEl.textContent = list.length < COMPANIES.length ? `— найдено: ${list.length}` : '';
  renderPage();
}

function goToPage(n) {
  const totalPages = Math.max(1, Math.ceil(currentFilteredList.length / PAGE_SIZE));
  currentPage = Math.min(Math.max(1, n), totalPages);
  renderPage();
  document.getElementById('companies-list')?.scrollIntoView({behavior: 'smooth', block: 'start'});
}

function renderPage() {
  const el = document.getElementById('companies-list');
  if (!el) return;
  const sorted = [...currentFilteredList].sort(compareCompanies);
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;
  const pageItems = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const cardsHtml = pageItems.map((c, idx) => {
    const isTop = c.featured;
    const tags = c.directions.slice(0,3).map(d=>`<span class="tag">🌍 ${d}</span>`).join('') +
                 c.tags.slice(0,2).map(t=>`<span class="tag">${t}</span>`).join('');
    // Приоритет кнопки "написать" — 14.08.2026, по прямому указанию
    // пользователя: Telegram → WhatsApp → VK → Instagram → сайт → телефон.
    // ВАЖНО (уточнено 14.08.2026): поле c.telegram — это КАНАЛ/ГРУППА
    // компании (то, что находит поиск агента), у канала нет чата, написать
    // напрямую нельзя. Поэтому кнопка "написать" использует ОТДЕЛЬНОЕ поле
    // c.tgcontact (личный аккаунт/бот, колонка AE в таблице) — оно
    // заполняется скриптом fix_telegram_contact_check.py, который ищет
    // личный контакт в описании канала, НЕ трогая само поле telegram
    // (канал остаётся как есть и показывается отдельной иконкой ниже, см.
    // reviewLinks). Если tgcontact пуст — просто идём дальше по цепочке
    // приоритета, а не в канал, где писать нельзя.
    // "Связаться" без ссылки (мёртвая кнопка) убрана — вместо неё честный
    // fallback на телефон (если есть) или явная пометка, что контактов нет.
    const contact = c.tgcontact
      ? `<a href="https://t.me/${c.tgcontact}" target="_blank"><button class="btn-primary">Написать в TG</button></a>`
      : c.whatsapp
      ? `<a href="${c.whatsapp}" target="_blank"><button class="btn-primary">Написать в WhatsApp</button></a>`
      : c.vk
      ? `<a href="${c.vk}" target="_blank"><button class="btn-primary">Написать в VK</button></a>`
      : c.instagram
      ? `<a href="${c.instagram}" target="_blank"><button class="btn-primary">Написать в Instagram</button></a>`
      : c.site
      ? `<a href="${c.site}" target="_blank"><button class="btn-primary">Перейти на сайт</button></a>`
      : (c.phone && c.phone !== '-')
      ? `<button type="button" class="btn-primary phone-reveal" data-phone="${c.phone}" onclick="revealPhone(this)">📞 Показать номер</button>`
      : `<button class="btn-primary" disabled style="opacity:.5;cursor:default;">Контакты уточняются</button>`;
    const phone = (c.phone && c.phone !== '-')
      ? `<div class="meta-item"><button type="button" class="phone-reveal" data-phone="${c.phone}" onclick="revealPhone(this)">📞 Показать номер</button></div>`
      : '';
    // Реальный логотип компании — 17.08.2026, по запросу пользователя
    // ("лейб можно брать с тг канала например, с сайта и прикреплять в
    // каталоге в карточке компании"). c.avatar по-прежнему может быть
    // 2-3-буквенным инициалом с цветным фоном (как у всех остальных
    // компаний) — тогда рендерим как раньше. Если же в это поле записан
    // URL картинки (взятый с логотипа сайта/аватарки TG-канала), рендерим
    // настоящий <img> вместо инициалов. Обратной совместимости это не
    // ломает — старые карточки avatar не начинается на "http", идут
    // старым путём.
    const avatarHtml = (c.avatar || '').startsWith('http')
      ? `<div class="card-avatar has-logo"><img src="${c.avatar}" alt="${c.name}" loading="lazy"></div>`
      : `<div class="card-avatar ${c.color}">${c.avatar}</div>`;
    // Кнопки-иконки на реальные карточки компании на картах/справочниках.
    // Показываем только те площадки, где карточка реально найдена —
    // никаких выдуманных ссылок или рейтингов на кнопке.
    // T-24 (21.08.2026): иконки 2ГИС/Авито/Дром раньше грузились с чужих
    // доменов (hotlink) — риск, что домен поменяет путь/введёт 404 без
    // предупреждения, плюс лишний DNS/TLS-хендшейк на сторонний хост на
    // каждую карточку. Скачаны и лежат локально в /platform-icons/.
    // Yandex/Google/VK/Instagram/Avto.ru/Telegram — уже были инлайн-SVG,
    // хотлинка не было, не трогали.
    const reviewLinks = [
      // Канал/группа Telegram компании (не для "написать" — см. contact
      // выше, там отдельное поле tgcontact) — просто ссылка подписаться/
      // почитать, если он найден.
      c.telegram ? `<a href="https://t.me/${c.telegram}" target="_blank" class="review-icon-btn review-telegram" title="Telegram-канал"><svg viewBox="0 0 24 24" width="24" height="24"><path fill="#29a9eb" d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg></a>` : '',
      c.yandex ? `<a href="${c.yandex}" target="_blank" class="review-icon-btn review-yandex" title="Яндекс Карты"><svg width="22" height="22" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8 1C4.6862 1 2 3.6862 2 7C2 8.6563 2.6711 10.156 3.7565 11.2417C4.8422 12.328 7.4 13.9 7.55 15.55C7.57249 15.7974 7.7516 16 8 16C8.2484 16 8.42751 15.7974 8.45 15.55C8.6 13.9 11.1578 12.328 12.2435 11.2417C13.3289 10.156 14 8.6563 14 7C14 3.6862 11.3138 1 8 1Z" fill="#FF4433"/><path d="M8.00002 9.10015C9.15982 9.10015 10.1 8.15994 10.1 7.00015C10.1 5.84035 9.15982 4.90015 8.00002 4.90015C6.84023 4.90015 5.90002 5.84035 5.90002 7.00015C5.90002 8.15994 6.84023 9.10015 8.00002 9.10015Z" fill="white"/></svg></a>` : '',
      c.google ? `<a href="${c.google}" target="_blank" class="review-icon-btn review-google" title="Google Карты"><svg viewBox="0 0 24 24" width="18" height="18"><path fill="#4285f4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34a853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#fbbc05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#ea4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg></a>` : '',
      c.gis2 ? `<a href="${c.gis2}" target="_blank" class="review-icon-btn review-2gis" title="2ГИС"><img src="/platform-icons/2gis.png" alt="2ГИС" width="28" height="28" style="object-fit:contain;border-radius:6px;"></a>` : '',
      c.instagram ? `<a href="${c.instagram}" target="_blank" class="review-icon-btn review-instagram" title="Instagram"><svg viewBox="0 0 24 24" width="16" height="16"><path fill="#fff" d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg></a>` : '',
      c.vk ? `<a href="${c.vk}" target="_blank" class="review-icon-btn review-vk" title="ВКонтакте"><svg viewBox="0 0 24 24" width="24" height="24"><path fill="#0077ff" d="m9.489.004.729-.003h3.564l.73.003.914.01.433.007.418.011.403.014.388.016.374.021.36.025.345.03.333.033c1.74.196 2.933.616 3.833 1.516.9.9 1.32 2.092 1.516 3.833l.034.333.029.346.025.36.02.373.025.588.012.41.013.644.009.915.004.98-.001 3.313-.003.73-.01.914-.007.433-.011.418-.014.403-.016.388-.021.374-.025.36-.03.345-.033.333c-.196 1.74-.616 2.933-1.516 3.833-.9.9-2.092 1.32-3.833 1.516l-.333.034-.346.029-.36.025-.373.02-.588.025-.41.012-.644.013-.915.009-.98.004-3.313-.001-.73-.003-.914-.01-.433-.007-.418-.011-.403-.014-.388-.016-.374-.021-.36-.025-.345-.03-.333-.033c-1.74-.196-2.933-.616-3.833-1.516-.9-.9-1.32-2.092-1.516-3.833l-.034-.333-.029-.346-.025-.36-.02-.373-.025-.588-.012-.41-.013-.644-.009-.915-.004-.98.001-3.313.003-.73.01-.914.007-.433.011-.418.014-.403.016-.388.021-.374.025-.36.03-.345.033-.333c.196-1.74.616-2.933 1.516-3.833.9-.9 2.092-1.32 3.833-1.516l.333-.034.346-.029.36-.025.373-.02.588-.025.41-.012.644-.013.915-.009ZM6.79 7.3H4.05c.13 6.24 3.25 9.99 8.72 9.99h.31v-3.57c2.01.2 3.53 1.67 4.14 3.57h2.84c-.78-2.84-2.83-4.41-4.11-5.01 1.28-.74 3.08-2.54 3.51-4.98h-2.58c-.56 1.98-2.22 3.78-3.8 3.95V7.3H10.5v6.92c-1.6-.4-3.62-2.34-3.71-6.92Z"/></svg></a>` : '',
      c.avito ? `<a href="${c.avito}" target="_blank" class="review-icon-btn review-avito" title="Авито"><img src="/platform-icons/avito.png" alt="Авито" width="26" height="26" style="object-fit:contain;"></a>` : '',
      c.drom ? `<a href="${c.drom}" target="_blank" class="review-icon-btn review-drom" title="Дром"><img src="/platform-icons/drom.png" alt="Дром" width="28" height="28" style="object-fit:contain;border-radius:6px;"></a>` : '',
      c.autoru ? `<a href="${c.autoru}" target="_blank" class="review-icon-btn review-autoru" title="Авто.ру"><svg width="26" height="26" viewBox="0 0 64.125 64.125" xmlns="http://www.w3.org/2000/svg" style="border-radius:6px;"><path fill="#FF1700" d="M0 0h64.125v64.125H0z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M18.184 22.822c-.587 0-1.147.25-1.54.687l-5.062 5.63v6.24c0 1.143.928 2.07 2.072 2.07h.209a5.628 5.628 0 0 1 11.043 0H38.89a5.628 5.628 0 0 1 11.043 0h1.007a2.072 2.072 0 0 0 2.071-2.07v-3.33a.797.797 0 0 0-.612-.775l-8.82-2.106-8.773-5.985a2.071 2.071 0 0 0-1.168-.36H18.185zm6.282 18.133H39.33a5.627 5.627 0 0 0 10.163 0h1.447a5.577 5.577 0 0 0 5.577-5.577v-3.33a4.302 4.302 0 0 0-3.304-4.184l-8.192-1.956-8.24-5.621a5.577 5.577 0 0 0-3.143-.97H18.185c-1.582 0-3.09.671-4.148 1.848l-5.256 5.847a2.746 2.746 0 0 0-.704 1.836v6.53a5.577 5.577 0 0 0 5.577 5.577h.65a5.627 5.627 0 0 0 10.162 0zm19.946-4.54a2.121 2.121 0 1 0 0 4.242 2.121 2.121 0 0 0 0-4.242zm-27.148 2.12a2.121 2.121 0 1 1 4.242.001 2.121 2.121 0 0 1-4.242 0z" fill="#fff"/></svg></a>` : ''
    ].join('');
    return `
    <article class="company-card ${isTop?'top':''} ${idx<2?'card-video-bg':''}" data-link="${c.link||'#'}" style="cursor:${c.link&&c.link!=='#'?'pointer':'default'}">
      <div class="card-header">
        ${avatarHtml}
        <div class="card-info">
          <div class="card-top">
            <div class="card-name">${c.name}</div>
            ${isTop?'<span class="top-badge">★ Рекомендуем</span>':''}
            ${c.egrulVerified
              ? `<span class="verified">✓ В ЕГРЮЛ с ${c.egrulYear} года</span>`
              : `<span class="verified verified-basic">✓ Проверена активность</span>`}
          </div>
          <div class="card-desc">${c.description}</div>
          <div class="card-tags">${tags}</div>
        </div>
        <div class="card-right">
          ${(() => {
            // 14.08.2026: старый блок рейтинга/числа отзывов убран — это
            // была агрегированная, непроверяемая цифра ("липовые отзывы").
            // 17.08.2026, по прямому запросу пользователя: кнопка больше не
            // ведёт на сторонние площадки — отзыв создаётся прямо у нас
            // (форма в модалке openReviewModal), проходит модерацию и
            // публикуется на карточке. Если уже есть опубликованные
            // отзывы — показываем их количество на самой кнопке.
            const n = (c.reviewsList || []).length;
            const label = n ? `★ ${n} ${reviewWordRu(n)}` : '✍️ Оставить отзыв';
            return `<button type="button" class="leave-review-btn" onclick="event.stopPropagation(); openReviewModal(${c.id})">${label}</button>`;
          })()}
        </div>
      </div>
      <div class="card-footer">
        <div class="card-meta">
          <div class="meta-item">Опыт: <strong>${c.years} лет</strong></div>
          <div class="meta-item">Доставлено: <strong>${c.delivered}</strong></div>
          ${phone}
        </div>
        <div class="card-actions">
          ${reviewLinks ? `<div class="review-links">${reviewLinks}</div>` : ''}
          ${contact}
        </div>
      </div>
    </article>`;
  });
  // Видео-фон за 1-й/2-й карточкой — 14.08.2026, по запросу пользователя:
  // ОДНО видео на высоту обеих карточек вместе, во всю ширину экрана (как
  // видео-фон у Калькулятора/Разослать запрос выше), а не два отдельных
  // видео по одному на карточку. Первые 2 карточки (по текущей сортировке
  // — сейчас топ/рекомендуемые) оборачиваются в .companies-video-wrap с
  // общим <video>, остальные карточки идут после как обычно.
  // 18.08.2026: с пагинацией видео-фон имеет смысл только на 1-й странице
  // (топ-компании всегда там благодаря compareCompanies) — на остальных
  // страницах первые 2 карточки этой страницы никак не "топ", видео за
  // ними было бы просто случайным.
  const videoCards = currentPage === 1 ? cardsHtml.slice(0, 2).join('') : '';
  const restCards = currentPage === 1 ? cardsHtml.slice(2).join('') : cardsHtml.join('');
  // T-14 (18.08.2026, аудит TASKS.md): 2.8МБ автоплей-видео на мобильном
  // трафике. В этой же сессии пользователь явно просил, чтобы видео на
  // мобильном было хорошо видно — поэтому не отключаем его на мобильном
  // по умолчанию, это противоречило бы прямому запросу. Но у части
  // пользователей явно включена экономия трафика (Data Saver в браузере/
  // ОС, navigator.connection.saveData) — для них этот сигнал уважаем и
  // показываем статичный кадр вместо тяжёлого видео.
  const videoBg = wantsLiteVideo()
    ? `<img class="companies-bg-video" src="/videos/card-bg-poster.jpg" alt="" loading="lazy">`
    : `<video class="companies-bg-video" autoplay muted loop playsinline preload="metadata" poster="/videos/card-bg-poster.jpg"><source src="/videos/card-bg.mp4" type="video/mp4"></video>`;
  const videoBlock = videoCards ? `
    <div class="companies-video-wrap">
      ${videoBg}
      <div class="companies-bg-overlay"></div>
      <div class="companies-video-content">${videoCards}</div>
    </div>` : '';
  // T-63: пагинация сверху тоже (не только снизу) — переключение страницы
  // без скролла в конец текущей.
  const topPagerHtml = buildPagerHtml(totalPages).replace('class="pager"', 'class="pager pager-top"');
  el.innerHTML = topPagerHtml + videoBlock + restCards + buildPagerHtml(totalPages);
  document.querySelector('.companies-title').textContent = `Компании в каталоге (${sorted.length})`;
}

// Разметка пагинации — простые кнопки Назад/1..N/Вперёд. При большом числе
// страниц (>7) показываем только окно вокруг текущей + первую/последнюю с
// многоточиями, чтобы не растягивать ряд на весь экран.
function buildPagerHtml(totalPages) {
  if (totalPages <= 1) return '';
  const pages = [];
  const add = n => pages.push(n);
  const win = 1;
  for (let n = 1; n <= totalPages; n++) {
    if (n === 1 || n === totalPages || (n >= currentPage - win && n <= currentPage + win)) add(n);
    else if (pages[pages.length - 1] !== '…') add('…');
  }
  const btn = (n, label, disabled) =>
    `<button type="button" class="pager-btn" ${disabled ? 'disabled' : `onclick="goToPage(${n})"`}>${label}</button>`;
  const numBtns = pages.map(n => n === '…'
    ? `<span class="pager-ellipsis">…</span>`
    : `<button type="button" class="pager-btn ${n === currentPage ? 'pager-current' : ''}" onclick="goToPage(${n})">${n}</button>`
  ).join('');
  return `<nav class="pager" aria-label="Страницы каталога">
    ${btn(currentPage - 1, '‹ Назад', currentPage === 1)}
    ${numBtns}
    ${btn(currentPage + 1, 'Вперёд ›', currentPage === totalPages)}
  </nav>`;
}

// DIR_MAP — общий словарь ключ->название направления, используется и
// шапкой (.dir чипы, одиночный выбор), и сайдбаром (чекбоксы, множественный
// выбор). checkedDirs по умолчанию = все ключи (все чекбоксы отмечены =
// сайдбар не сужает список, как и было визуально раньше) — но раньше
// чекбоксы были просто картинкой, ни к чему не подключённой, с ВЫДУМАННЫМИ
// цифрами вроде "Китай (89)" (реальных компаний с Китаем — на порядок
// меньше). Теперь и подключены, и цифры настоящие, считаются из COMPANIES.
const DIR_MAP = {china:'Китай',korea:'Корея',japan:'Япония',usa:'США',uae:'ОАЭ',europe:'Европа',canada:'Канада',georgia:'Грузия'};
let activeDir = 'all';
let checkedDirs = new Set(Object.keys(DIR_MAP));

// T-64 (21.08.2026): фильтр по городу офиса. '__none__' — отдельное
// значение для компаний без определённого города (не выкидываем их из
// каталога молча, честно показываем как отдельную группу).
let selectedCity = 'all';

function populateCityFilter() {
  const sel = document.getElementById('cityFilter');
  if (!sel) return;
  const cities = [...new Set(COMPANIES.map(c => c.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  const noneCount = COMPANIES.filter(c => !c.city).length;
  let html = '<option value="all">Все города</option>';
  html += cities.map(c => `<option value="${c}">${c}</option>`).join('');
  if (noneCount) html += `<option value="__none__">Без указания города (${noneCount})</option>`;
  sel.innerHTML = html;
}

function onCityFilterChange(sel) {
  selectedCity = sel.value;
  applyFilters();
}

function filterDir(el, dir) {
  document.querySelectorAll('.dir').forEach(d=>d.classList.remove('active'));
  el.classList.add('active');
  activeDir = dir;
  applyFilters();
  // 24.08.2026 (репорт пользователя: "карточки не пересчитываются по
  // выбранному направлению"): фильтрация на самом деле всегда работала
  // правильно — баг был в другом: кнопки направлений стоят у самого верха
  // страницы, а каталог (#catalog) далеко внизу, после калькулятора и
  // статистики. Без автоскролла пользователь после клика видит тот же
  // экран, что и до клика, и решает, что ничего не изменилось — хотя
  // список карточек ниже уже пересчитан. doSearch() такой скролл уже
  // делал, сюда добавили то же самое для консистентности.
  document.getElementById('catalog')?.scrollIntoView({behavior: 'smooth', block: 'start'});
}

// 24.08.2026 (по вопросу пользователя: "если компания записана на
// английском, можно ли писать по-русски и предложит вариант компании на
// английском"): раньше поиск был обычным substring-совпадением — запрос
// на кириллице никак не находил компанию с латинским названием
// (Westmotors, VladTD и т.п.). Добавлена простая транслитерация запроса
// кириллица -> латиница (посимвольная, без словаря) — если введённый
// текст на кириллице, пробуем ЕЩЁ и его латинскую транслитерацию против
// названия/описания. Точность не 100% (русское "в" может значить и v, и
// w, "х" — и h, и kh), но покрывает большинство обычных случаев ("вестмо
// торс" -> "vestmotors" всё равно не совпадёт с "westmotors" — это
// известное ограничение транслитерации, не баг).
// TEST-EXTRACT-START (test_search.js вырезает отсюда досюда для юнит-теста
// поиска — держите этот блок самодостаточным, без зависимостей на DOM или
// на остальной код файла, иначе извлечение сломается).
const TRANSLIT_MAP = {
  а:'a', б:'b', в:'v', г:'g', д:'d', е:'e', ё:'e', ж:'zh', з:'z', и:'i',
  й:'y', к:'k', л:'l', м:'m', н:'n', о:'o', п:'p', р:'r', с:'s', т:'t',
  у:'u', ф:'f', х:'h', ц:'ts', ч:'ch', ш:'sh', щ:'sch', ъ:'', ы:'y',
  ь:'', э:'e', ю:'yu', я:'ya',
};
function translit(s) {
  return s.split('').map(ch => TRANSLIT_MAP[ch] ?? ch).join('');
}

// 24.08.2026 (репорт пользователя: "забиваю май авто и не находит"):
// буквенная транслитерация выше не ловит ФОНЕТИЧЕСКОЕ написание — "MY"
// произносится как английское "my" (рифмуется с "eye"), по-русски это
// на слух "май", а не побуквенная транслитерация "м"+"ы". Для таких
// случаев словарь ничем не заменить — точечно прописываем известные
// произносимые не по правилам названия здесь по мере репортов
// пользователей, ключ — точное название компании как в таблице.
const SEARCH_ALIASES = {
  'my avto': ['май авто', 'майавто'],
};
function matchesQuery(c, q, qTranslit) {
  const name = c.name.toLowerCase();
  const desc = c.description.toLowerCase();
  if (name.includes(q) || desc.includes(q) ||
      c.directions.some(d=>d.toLowerCase().includes(q)) || c.tags.some(t=>t.toLowerCase().includes(q))) {
    return true;
  }
  if (qTranslit !== q && (name.includes(qTranslit) || desc.includes(qTranslit))) return true;
  const aliases = SEARCH_ALIASES[name];
  return !!aliases && aliases.some(a => a.includes(q) || q.includes(a));
}
// TEST-EXTRACT-END

function applyFilters() {
  let list = COMPANIES;
  if (activeDir !== 'all' && DIR_MAP[activeDir]) list = list.filter(c=>c.directions.includes(DIR_MAP[activeDir]));
  if (checkedDirs.size < Object.keys(DIR_MAP).length) {
    const allowed = [...checkedDirs].map(k=>DIR_MAP[k]);
    list = list.filter(c=>c.directions.some(d=>allowed.includes(d)));
  }
  // T-64: фильтр по городу офиса.
  if (selectedCity !== 'all') {
    list = selectedCity === '__none__' ? list.filter(c => !c.city) : list.filter(c => c.city === selectedCity);
  }
  // Поиск — 14.08.2026, расширен по запросу пользователя: раньше искал
  // только по названию/описанию/направлению, теперь ещё и по тегам
  // ("хэштегам" вроде "Под ключ", "Без посредников"). Работает для любых
  // букв/цифр (кириллица/латиница/цифры вперемешку) "из коробки" — это
  // обычный регистронезависимый substring-поиск через .includes(), в
  // JS toLowerCase()/includes() не завязаны на конкретный алфавит.
  const q = document.getElementById('mainSearch')?.value.toLowerCase().trim();
  if (q) list = list.filter(c => matchesQuery(c, q, translit(q)));
  renderCompanies(list);
}

// Автоподсказки под полем поиска — 14.08.2026, по запросу пользователя
// ("автоматическая подсказка на выбор"). Ищет по тому же набору полей,
// что и сам поиск (имя/теги/направления), показывает до 8 совпадений,
// клик по подсказке подставляет точное название в поле, применяет фильтр
// и прокручивает к каталогу — не нужно листать весь отфильтрованный
// список руками, чтобы найти конкретную компанию по имени.
function updateSearchSuggestions(rawQuery) {
  const box = document.getElementById('searchSuggestions');
  if (!box) return;
  const q = rawQuery.toLowerCase().trim();
  if (!q) { box.style.display = 'none'; box.innerHTML = ''; return; }
  const qTranslit = translit(q);
  const matches = COMPANIES.filter(c => {
    const name = c.name.toLowerCase();
    if (name.includes(q) ||
        c.tags.some(t => t.toLowerCase().includes(q)) ||
        c.directions.some(d => d.toLowerCase().includes(q))) return true;
    if (qTranslit !== q && name.includes(qTranslit)) return true;
    const aliases = SEARCH_ALIASES[name];
    return !!aliases && aliases.some(a => a.includes(q) || q.includes(a));
  }).slice(0, 8);
  if (!matches.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
  box.innerHTML = matches.map(c => {
    const meta = c.directions[0] ? `🌍 ${c.directions[0]}` : (c.tags[0] || '');
    return `<div class="search-suggestion-item" data-name="${c.name.replace(/"/g,'&quot;')}">` +
      `<span class="sugg-name">${c.name}</span><span class="sugg-meta">${meta}</span></div>`;
  }).join('');
  box.style.display = 'block';
}

document.getElementById('searchSuggestions')?.addEventListener('click', e => {
  const item = e.target.closest('.search-suggestion-item');
  if (!item) return;
  const input = document.getElementById('mainSearch');
  input.value = item.dataset.name;
  applyFilters();
  document.getElementById('searchSuggestions').style.display = 'none';
  document.getElementById('catalog')?.scrollIntoView({behavior: 'smooth'});
});

document.addEventListener('click', e => {
  if (!e.target.closest('.search-wrap')) {
    const box = document.getElementById('searchSuggestions');
    if (box) box.style.display = 'none';
  }
});

document.getElementById('mainSearch')?.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const box = document.getElementById('searchSuggestions');
    if (box) box.style.display = 'none';
  }
});

function revealPhone(btn) {
  // Номер не палим в открытую в тексте страницы — только по явному клику.
  var phone = btn.dataset.phone;
  if (!phone) return;
  btn.outerHTML = `<a href="tel:${phone.replace(/[^\d+]/g,'')}" class="phone-reveal phone-revealed">📞 ${phone}</a>`;
}

// Сайдбар "Направление" (чекбоксы) — раньше был чисто декоративным: ни
// одного обработчика вообще (клик ничего не делал), а цифры рядом были
// выдуманными. Пользователь заметил это как баг ("галочку ставишь —
// фильтрация не происходит") — 10.08.2026, подключено по-настоящему,
// счётчики теперь настоящие. ("География СНГ" была рядом же — но
// пользователь решил, что она на сайте не нужна, и её убрали целиком:
// HTML/CSS/JS, 10.08.2026.)
// T-11 (18.08.2026): кнопка "🔎 Фильтры" видна только на мобильном (см.
// .mobile-filters-toggle в CSS), просто переключает класс .mobile-open у
// .sidebar — сами фильтры (initSidebarFilters() ниже) от этого не зависят.
function toggleMobileFilters() {
  document.querySelector('.sidebar')?.classList.toggle('mobile-open');
}

function initSidebarFilters() {
  document.querySelectorAll('.filter-opt input[type=checkbox]').forEach(cb => {
    const dir = cb.dataset.dir;
    if (!dir) return;
    const countEl = cb.closest('.filter-opt')?.querySelector('.filter-count');
    if (countEl) countEl.textContent = '(' + COMPANIES.filter(c=>c.directions.includes(DIR_MAP[dir])).length + ')';
    cb.addEventListener('change', () => {
      if (cb.checked) checkedDirs.add(dir); else checkedDirs.delete(dir);
      applyFilters();
    });
  });
}

document.getElementById('mainSearch')?.addEventListener('input', e => {
  applyFilters();
  updateSearchSuggestions(e.target.value);
});
window.addEventListener('DOMContentLoaded', ()=>{
  // T-14: тот же принцип, что и у companies-bg-video выше (см.
  // wantsLiteVideo()) — статичное промо-видео над калькулятором тоже не
  // грузим тем, кто явно попросил браузер экономить трафик.
  if (wantsLiteVideo()) {
    const pv = document.querySelector('video.promo-video');
    if (pv) {
      pv.removeAttribute('autoplay');
      pv.querySelectorAll('source').forEach(s => s.remove());
      pv.load();
    }
  }
  renderCompanies(COMPANIES);
  initSidebarFilters();
  populateCityFilter();
  document.getElementById('companies-list').addEventListener('click', function(e){
    var card = e.target.closest('.company-card');
    if(card){
      var btn = e.target.closest('a,button');
      if(!btn){
        var link = card.dataset.link;
        if(link && link !== '#') window.open(link, '_blank');
      }
    }
  });
  updateQuickNav();
});

// T-63 (21.08.2026): плавающая кнопка быстрой навигации — до каталога с
// начала страницы нужно проскроллить мимо hero/калькулятора/промо-видео/
// формы заявки, это и была жалоба "долго листать вниз". Кнопка появляется
// после небольшого скролла и работает в обе стороны: выше каталога —
// прыгает к нему, внутри/ниже каталога — прыгает наверх страницы.
function quickNavClick() {
  const btn = document.getElementById('quickNavBtn');
  if (btn && btn.dataset.mode === 'up') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function updateQuickNav() {
  const btn = document.getElementById('quickNavBtn');
  const catalog = document.getElementById('catalog');
  if (!btn || !catalog) return;
  const scrollY = window.scrollY || window.pageYOffset;
  if (scrollY < 300) {
    btn.classList.remove('visible');
    return;
  }
  btn.classList.add('visible');
  const catalogTop = catalog.getBoundingClientRect().top + scrollY;
  if (scrollY < catalogTop - 80) {
    btn.textContent = '↓ К каталогу';
    btn.dataset.mode = 'down';
  } else {
    btn.textContent = '↑ Наверх';
    btn.dataset.mode = 'up';
  }
}

// requestAnimationFrame-throttling — скролл стреляет событиями чаще, чем
// нужно пересчитывать позицию кнопки, без троттлинга это лишняя нагрузка
// на каждый пиксель скролла.
let _quickNavTicking = false;
window.addEventListener('scroll', () => {
  if (!_quickNavTicking) {
    requestAnimationFrame(() => { updateQuickNav(); _quickNavTicking = false; });
    _quickNavTicking = true;
  }
});
