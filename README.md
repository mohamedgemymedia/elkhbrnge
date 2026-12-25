# الخبرنجي — موقع أخبار (نسخة مستخدم + أدمن)

موقع أخبار عربي (RTL) ثابت بالكامل: HTML/CSS/JS بدون أي فريمورك أو خدمة مدفوعة.
الاستضافة: GitHub Pages. النشر: من لوحة التحكم بتوكن GitHub في المتصفح.

## الصفحات
- `index.html` — الرئيسية (شريط عاجل + كارت مميز + بلوكات الأقسام + الأكثر قراءة)
- `sections/<slug>.html` — صفحة لكل قسم
- `articles/<slug>.html` — صفحة مستقلة لكل خبر (title/description/canonical + schema NewsArticle)
- `breaking.html` — كل الأخبار العاجلة
- `search.html` — بحث فوري داخل الموقع
- `about.html` / `privacy.html` / `404.html`
- `admin/index.html` — لوحة التحكم

## لوحة التحكم
1. افتح `/admin/` وأدخل: الريبو (`owner/repo`)، الفرع (`main`)، والتوكن (fine-grained token بصلاحية Contents: Read and write على الريبو ده بس).
2. «حفظ واختبار الاتصال».
3. أضف خبر: عنوان، وصف، قسم، تاريخ، صورة رئيسية، نص (سطر فاضي = فقرة، `##` عنوان فرعي، `>` اقتباس)، وصور داخل النص بتحديد «بعد الفقرة رقم كام» + تعليق لكل صورة.
4. «نشر على الموقع» = كوميت واحد فيه: صفحة الخبر + تحديث الرئيسية والأقسام + `sitemap.xml` + `data/articles.json`.

التوكن بيتخزن في متصفح المحرر فقط (localStorage) ومش موجود في كود الموقع.

## أول رفع (seed) — مرة واحدة
الريبو الجديد مالوش فرع `main`، فمفيش Pages يشتغل عليه. الـseed هو اللي بيعمل الفرع بأول كوميت كامل
(index + assets + صور + README + admin) ويفعّل Pages:

```
node build.mjs
GH_TOKEN=github_pat_xxx node tools/seed-upload.mjs --repo owner/mansheet
```

بعد الـseed، كل النشر اليومي بيتم من لوحة التحكم (كوميت واحد لكل نشر، وبس الملفات اللي اتغيرت).
الأدمن كمان بيعرف يعمل أول كوميت بنفسه لو الفرع مش موجود (بس لازم الملفات الأساسية تكون متاحة عنده).

## البناء محليًا
```
node build.mjs          # يبني الموقع الحي من data/articles.json (فاضي = موقع فاضي جاهز)
node build.mjs --demo   # يبني نسخة تجريبية كاملة في _demo/ من /downloads/mansheet-demo/articles.json
node tools/dev-server.mjs   # سيرفر محلي على 8811 + يقبل النشر من الأدمن (وضع اختبار)
```

## الملفات
- `data/site.json` — اسم الموقع، الوصف، الأقسام، رابط الأساس (baseUrl)
- `data/articles.json` — كل الأخبار (المصدر)
- `data/feed.json` — نسخة خفيفة للبحث في المتصفح
- `assets/css/site.css`, `assets/js/site.js`, `assets/js/render.js` (المولّد المشترك بين البناء والأدمن)
