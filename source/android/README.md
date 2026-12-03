# مصدر تطبيق الأندرويد

غلاف WebView خفيف حول `index.html` مع جسر أصلي (`AndroidBridge`) يمرّر طلبات ubus
عبر HTTP من كود جافا، لتجاوز قيود CORS في المتصفحات.

## البناء

```sh
./build.sh
```

- ينسخ `../../index.html` إلى `assets/`، ثم: aapt2 ‏→ javac ‏→ d8 ‏→ zipalign ‏→ apksigner.
- يحتاج: JDK 17 + Android SDK (platform 34 + build-tools 34).
- أيقونات المشغّل تُولَّد بـ `make_icon.py` (ملفات `res/mipmap-*` غير مرفوعة هنا لأنها ثنائية).

## التوقيع

- مفتاح التوقيع (`keystore/wesam-router.jks`) **غير منشور** في هذا المستودع عمدًا.
- لبناء نسخة قابلة للتثبيت فوق النسخ المنشورة يجب التوقيع بنفس المفتاح الخاص بصاحب التطبيق.
- الحزمة: `com.wesamtech.routercontrol` — minSdk 24 / targetSdk 34.
