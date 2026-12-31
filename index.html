<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#0f4c5c">
  <meta name="description" content="نظام متابعة المهام والشيفت والوقت الإضافي والتقارير الشهرية لصيدلية الطرشوبي">
  <base target="_top">
  <title>نظام تتبع المهام — صيدلية الطرشوبي</title>
  <link rel="icon" type="image/png" href="icon-192.png">
  <link rel="apple-touch-icon" href="icon-192.png">
  <link rel="manifest" href="manifest.json">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="app.css">
  <script src="settings.js"></script>
</head>
<body>
  <div id="toasts" class="toasts" aria-live="polite" aria-atomic="false"></div>

  <!-- شاشة تسجيل الدخول -->
  <main id="loginWrap" class="login-wrap">
    <section id="login" class="card login-card" aria-labelledby="loginTitle">
      <div class="logo">
        <img src="icon-192.png" alt="شعار صيدلية الطرشوبي" width="84" height="84">
        <h1>صيدلية الطرشوبي</h1>
        <p class="logo-sub">نظام تتبع المهام</p>
      </div>

      <form id="loginForm" class="login-form" novalidate>
        <h2 id="loginTitle">تسجيل الدخول للنظام</h2>

        <div id="loginAlert" class="inline-alert" role="alert" hidden></div>

        <div class="field">
          <label for="name">اسم الموظف</label>
          <select id="name" name="name" autocomplete="username" required disabled>
            <option value="">جاري تحميل الأسماء...</option>
          </select>
        </div>

        <div class="field">
          <label for="pin">الرقم السري</label>
          <div class="pw-wrap">
            <input id="pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="أدخل الرقم السري" required>
            <button type="button" id="togglePin" class="pw-toggle" aria-label="إظهار الرقم السري" aria-pressed="false" title="إظهار / إخفاء">👁</button>
          </div>
        </div>

        <label class="check check-row" for="keep">
          <input type="checkbox" id="keep">
          <span>احتفظ بتسجيل الدخول على هذا الجهاز</span>
        </label>
        <p class="helper-note">لا تفعّل هذا الخيار على جهاز مشترك داخل الصيدلية.</p>

        <button type="submit" id="enter" class="btn-primary btn-block" disabled>دخول</button>
        <p id="loginLoadingHint" class="helper-note center" hidden>جاري استعادة الجلسة...</p>
      </form>
    </section>
  </main>

  <!-- التطبيق الداخلي -->
  <div id="app" class="app-shell" hidden>
    <div id="drawerBackdrop" class="drawer-backdrop" hidden></div>

    <aside id="sidebar" class="sidebar" aria-label="القائمة الرئيسية">
      <div class="sidebar-head">
        <div class="brand-row">
          <img src="icon-192.png" alt="" width="38" height="38">
          <span class="brand">نظام تتبع المهام</span>
        </div>
        <button type="button" id="menuClose" class="icon-btn menu-close" aria-label="إغلاق القائمة">✕</button>
      </div>

      <nav class="side-nav" id="sideNav">
        <button type="button" id="tFixed" class="nav-btn on" data-tab="fixed">المهام الثابتة</button>
        <button type="button" id="tTasks" class="nav-btn" data-tab="tasks">
          <span>المهام المسندة</span>
          <span id="tasksBadge" class="badge badge-late" hidden>0</span>
        </button>
        <button type="button" id="tNeg" class="nav-btn" data-tab="neg" hidden>إيجابيات وسلبيات</button>
        <button type="button" id="tMsg" class="nav-btn" data-tab="msg">
          <span>رسائل الشيفت</span>
          <span id="msgBadge" class="badge" hidden>0</span>
        </button>
        <button type="button" id="tExtra" class="nav-btn" data-tab="extra" hidden>الوقت الإضافي</button>

        <button type="button" id="tSet" class="nav-btn" data-tab="settings">⚙️ الإعدادات</button>

        <div class="nav-sep" role="separator"></div>

        <a id="tShort" class="nav-link" href="https://script.google.com/macros/s/AKfycbyS-irwAlXSB6_7yqP75va2ie6vXGLNnKI4_Z0f5yyMIgSQ7ypmWZ3sZKJT4hhoupoLKQ/exec" target="_blank" rel="noopener">تسجيل العجز والزيادة ↗</a>
        <a id="attLink" class="nav-link" href="https://script.google.com/macros/s/AKfycbxZAMGVzo0S3Z5Zm57cRbXSO_4ogu96I4pgvQQAtLtC_2ynbTfiUAy-QYxKFmtwGTNl/exec" target="_blank" rel="noopener">الحضور والانصراف ↗</a>

        <button type="button" id="out" class="nav-btn nav-out">تسجيل الخروج</button>
      </nav>
    </aside>

    <div class="work">
      <header class="topbar">
        <div class="topbar-start">
          <button type="button" id="menu" class="menu-btn" aria-label="فتح القائمة" aria-controls="sidebar" aria-expanded="false">☰</button>
          <div>
            <h1 id="hello" class="hello"></h1>
            <div id="lastUpdated" class="last-updated"></div>
          </div>
        </div>
        <button type="button" id="refresh" class="btn-accent">تحديث</button>
      </header>

      <main class="content">
        <div id="updateBanner" class="update-banner" role="status" hidden>
          <span>في نسخة جديدة من التطبيق متاحة الآن.</span>
          <button type="button" id="updateReload" class="btn-accent btn-sm">تحديث الآن</button>
        </div>
        <div id="msg" class="inline-alert" role="alert" hidden></div>

        <!-- لوحة النهارده (للمشرف/المدير) -->
        <details id="todayPanel" class="card today-panel" open hidden>
          <summary>📋 النهارده</summary>
          <div id="todayBody" class="today-body"></div>
        </details>

        <!-- التقرير الشهري (للمدير) -->
        <details id="repPanel" class="card rep-panel" hidden>
          <summary>📊 التقرير الشهري (من 21 إلى 20)</summary>
          <div class="rep-controls">
            <div class="field inline-field">
              <label for="repMonth">الشهر</label>
              <input id="repMonth" type="month">
            </div>
            <button type="button" id="repGo" class="btn-primary">عرض التقرير</button>
            <button type="button" id="repCsv" class="btn-outline" hidden>تصدير Excel (CSV)</button>
            <button type="button" id="repPrint" class="btn-outline" hidden>طباعة</button>
          </div>
          <div id="repOut" class="rep-out"></div>
        </details>

        <!-- الإحصائيات + ملخص اليوم -->
        <section id="stats" class="stats" aria-label="إحصائيات المهام"></section>
        <section id="sumBox" class="card sumbox" hidden></section>

        <!-- زر وفورم إسناد مهمة جديدة -->
        <div id="assignToggleWrap" class="assign-toggle" hidden>
          <button type="button" id="newTaskBtn" class="btn-primary">+ مهمة جديدة</button>
        </div>

        <form id="assign" class="card form-card" hidden novalidate>
          <h2>إسناد مهمة جديدة</h2>
          <div class="field">
            <label for="title">عنوان المهمة</label>
            <input id="title" list="titles" placeholder="اختر أو اكتب عنوان المهمة" autocomplete="off">
            <datalist id="titles">
              <option value="يومي"></option>
              <option value="أسبوعي"></option>
              <option value="شهري"></option>
              <option value="عاجل"></option>
              <option value="مؤجل"></option>
            </datalist>
          </div>
          <div class="field">
            <label for="text">التفاصيل</label>
            <textarea id="text" rows="3" placeholder="تفاصيل المطلوب"></textarea>
          </div>
          <div class="field">
            <label for="due">ميعاد التسليم (اختياري)</label>
            <input id="due" type="datetime-local">
          </div>
          <div class="row wrap-row">
            <button type="button" id="pickAll" class="btn-outline">تحديد / إلغاء الكل</button>
            <button type="button" id="pickShift" class="btn-outline">اللي في الشيفت</button>
          </div>
          <div id="to" class="checks-grid"></div>
          <button type="submit" id="add" class="btn-primary">إسناد المهمة</button>
        </form>

        <!-- نشاط خارج المهام -->
        <section id="coverBox" class="card form-card" hidden>
          <h2>نشاط خارج المهام</h2>
          <div class="grid-2">
            <div class="field" id="cvEmpWrap">
              <label for="cvEmp">الموظف</label>
              <select id="cvEmp"></select>
            </div>
            <div class="field">
              <label for="cvType">نوع النشاط</label>
              <select id="cvType"></select>
            </div>
          </div>
          <div class="field" id="cvCashierWrap" hidden>
            <label for="cvCashier">مكان مين؟</label>
            <select id="cvCashier"></select>
          </div>
          <div class="field">
            <label for="cvNote">ملاحظة (إجبارية في "أخرى")</label>
            <input id="cvNote" placeholder="اكتب ملاحظة">
          </div>
          <button type="button" id="cvStart" class="btn-primary">بدء النشاط</button>
          <div id="cvList" class="cover-list"></div>
        </section>

        <!-- زرين مهامي / بقية الصيدلية -->
        <div id="fixedSwitch" class="switch" hidden>
          <button type="button" id="swMine" class="on">مهامي</button>
          <button type="button" id="swOthers">بقية الصيدلية</button>
        </div>

        <!-- شريط الفلاتر -->
        <section id="filterBar" class="fbar" aria-label="تصفية المهام">
          <input id="fSearch" type="search" placeholder="🔍 بحث بالعنوان أو الموظف أو الملاحظة" aria-label="بحث في المهام">
          <select id="filter" aria-label="تصفية حسب الموظف" hidden></select>
          <select id="fStatus" aria-label="تصفية حسب الحالة" hidden></select>
          <input id="fDate" type="date" aria-label="تصفية حسب تاريخ البدء" title="تاريخ البدء" hidden>
          <button type="button" id="fClear" class="btn-outline">مسح الفلاتر</button>
        </section>
        <div id="fCount" class="fcount"></div>

        <!-- قائمة المهام -->
        <section id="list" class="list"></section>

        <!-- تبويب الإعدادات -->
        <section id="settingsTab" hidden>
          <div class="card form-card">
            <h2>المظهر</h2>
            <div class="field">
              <label for="setTheme">التصميم</label>
              <select id="setTheme">
                <option value="light">فاتح</option>
                <option value="dark">ليلي</option>
                <option value="auto">حسب الجهاز</option>
              </select>
            </div>
            <div class="field">
              <label for="setFont">حجم العرض</label>
              <select id="setFont">
                <option value="1">عادي</option>
                <option value="1.1">كبير</option>
                <option value="1.2">كبير جداً</option>
              </select>
            </div>
            <p class="helper-note">الإعدادات دي بتتحفظ على الجهاز ده بس.</p>
          </div>
          <div id="notifBox" class="card form-card">
            <h2>الإشعارات والتحديث التلقائي</h2>
            <div id="ntStatus" class="helper-note"></div>
            <label class="check check-row" for="ntEnabled">
              <input type="checkbox" id="ntEnabled">
              <span>تفعيل إشعارات الجهاز (تظهر طول ما التطبيق مفتوح)</span>
            </label>
            <div class="row wrap-row">
              <button type="button" id="ntAsk" class="btn-outline btn-sm">السماح بالإشعارات</button>
              <button type="button" id="ntTest" class="btn-outline btn-sm">تجربة إشعار</button>
            </div>
            <label class="check check-row" for="ntSound">
              <input type="checkbox" id="ntSound">
              <span>تشغيل صوت تنبيه عند وصول إشعار جديد</span>
            </label>
            <div class="field">
              <label for="ntInterval">التحديث التلقائي في الخلفية</label>
              <select id="ntInterval">
                <option value="0">مقفول (يدوي فقط)</option>
                <option value="2">كل دقيقتين</option>
                <option value="5">كل 5 دقائق</option>
                <option value="10">كل 10 دقائق</option>
              </select>
            </div>
            <div class="checks-grid">
              <div class="checks-title">نبّهني عند:</div>
              <label class="check" for="ntTasks"><input type="checkbox" id="ntTasks"><span>مهام مسندة جديدة</span></label>
              <label class="check" for="ntLate"><input type="checkbox" id="ntLate"><span>مهام متأخرة</span></label>
              <label class="check" for="ntMsgs"><input type="checkbox" id="ntMsgs"><span>رسائل شيفت بدون تأكيد علم</span></label>
            </div>
            <p class="helper-note">إشعارات الجهاز بتشتغل والتطبيق مفتوح. أما والتطبيق مقفول تماماً، بوت تليجرام هو اللي بيبعت التنبيهات.</p>
          </div>
          <form id="adminBox" class="card form-card" novalidate hidden>
            <div class="card-head-row">
              <h2>الموظفين والصلاحيات</h2>
              <button type="button" id="admReload" class="btn-outline btn-sm">تحديث القائمة</button>
            </div>
            <input id="admSearch" type="search" placeholder="ابحث بالاسم أو الكود" aria-label="بحث عن موظف">
            <div id="admList" class="adm-people"></div>
            <select id="admPick" hidden></select>
            <h3 id="admTitle">موظف جديد</h3>
            <div class="grid-2"><div class="field"><label for="admName">الاسم</label><input id="admName" ></div><div class="field"><label for="admCode">كود الحضور</label><input id="admCode" inputmode="numeric"></div></div>
            <div class="field"><label>الدور (بيحدد الصلاحيات)</label><div id="admRoles" class="adm-chips"></div><select id="admRole" hidden></select></div>
            <div class="field"><label for="admPin">الرقم السري</label>
              <div class="row"><input id="admPin" type="password" inputmode="numeric" autocomplete="new-password"><button type="button" id="admEye" class="btn-outline btn-sm">إظهار</button><button type="button" id="admGen" class="btn-outline btn-sm">توليد رقم</button></div></div>
            <div class="field"><label>الشيفت</label><div id="admShifts" class="adm-chips"></div></div>
            <div class="grid-2"><div class="field"><label for="admStart">من</label><input id="admStart" type="time"></div><div class="field"><label for="admEnd">إلى</label><input id="admEnd" type="time"></div></div>
            <div class="field"><label>يوم الراحة</label><div id="admDays" class="adm-chips"></div><input id="admRest" type="hidden"></div>
            <label class="check check-row"><input type="checkbox" id="admActive"><span>الحساب شغال</span></label>
            <div id="admMsg" class="inline-alert" role="alert" hidden></div>
            <button type="submit" id="admSave" class="btn-primary">إضافة الموظف</button>
          </form>
        </section>

        <!-- تبويب الوقت الإضافي -->
        <section id="extraTab" hidden>
          <form id="extraForm" class="card form-card" novalidate>
            <h2>تسجيل وقت إضافي</h2>
            <div id="extraEmps" class="checks-grid"></div>
            <div id="extraTimes"></div>
            <div class="field">
              <label for="extraReason">السبب</label>
              <input id="extraReason" placeholder="اكتب سبب الوقت الإضافي">
            </div>
            <button type="submit" id="extraSave" class="btn-primary">تسجيل</button>
          </form>
          <div id="extraList" class="list"></div>
        </section>

        <!-- تبويب الإيجابيات والسلبيات -->
        <section id="negTab" hidden>
          <form id="negForm" class="card form-card" novalidate>
            <h2>تسجيل إيجابية أو سلبية</h2>
            <div class="grid-2">
              <div class="field">
                <label for="negType">النوع</label>
                <select id="negType">
                  <option value="❌">❌ سلبية</option>
                  <option value="✅">✅ إيجابية</option>
                </select>
              </div>
              <div class="field">
                <label for="negEmp">الموظف</label>
                <select id="negEmp"></select>
              </div>
            </div>
            <div class="field">
              <label for="negText">التفاصيل</label>
              <textarea id="negText" rows="3" placeholder="اكتب التفاصيل"></textarea>
            </div>
            <div class="field">
              <label for="negFile">إرفاق صورة (اختياري)</label>
              <input id="negFile" type="file" accept="image/*">
              <div id="negPreview" class="img-preview" hidden></div>
            </div>
            <button type="submit" id="negSave" class="btn-primary">حفظ</button>
          </form>
          <div class="fbar">
            <select id="negFilter" aria-label="تصفية حسب الموظف"></select>
            <div id="negCount" class="fcount"></div>
          </div>
          <div id="negList" class="list"></div>
        </section>

        <!-- تبويب رسائل الشيفت -->
        <section id="smTab" hidden>
          <form id="smForm" class="card form-card" novalidate>
            <h2>رسالة لمسئول الشيفت</h2>
            <div class="grid-2">
              <div class="field">
                <label for="smTo">إلى</label>
                <select id="smTo"></select>
              </div>
              <div class="field">
                <label for="smType">نوع الرسالة</label>
                <select id="smType">
                  <option>تنبيه عام</option>
                  <option>إجازة موظف</option>
                  <option>مراجعة فاتورة</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="smText">نص الرسالة</label>
              <textarea id="smText" rows="3" placeholder="اكتب الرسالة"></textarea>
            </div>
            <div class="field">
              <label for="smFile">إرفاق صورة (اختياري)</label>
              <input id="smFile" type="file" accept="image/*">
              <div id="smPreview" class="img-preview" hidden></div>
            </div>
            <button type="submit" id="smSend" class="btn-primary">إرسال الرسالة</button>
          </form>
          <div id="smList" class="list"></div>
        </section>
      </main>
    </div>
  </div>

  <script src="bridge.js"></script>
  <script src="app.js"></script>
  <script src="admin.js"></script>
  <script src="notify.js"></script>
</body>
</html>
