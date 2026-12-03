# مصدر تطبيق الويندوز (Electron)

غلاف Electron حول `index.html` مع جسر (`electronAPI` عبر preload + IPC) ينفّذ طلبات
ubus من العملية الرئيسية، لتجاوز قيود CORS.

## البناء

```sh
npm install
npx electron-builder --win portable   # ملف EXE واحد
# أو:
npx electron-builder --win dir        # مجلد جاهز للتشغيل
```

- انسخ أحدث `../../index.html` بجانب `main.js` قبل البناء.
- `webSecurity: false` مقصود وموثّق: التطبيق يتصل براوتر المستخدم المحلي الذي لا يرسل
  ترويسات CORS. لا يُستخدم هذا الإعداد إلا لهذا الغرض.
- الروابط الخارجية (مثل تنزيل التحديثات) تُفتح في متصفح النظام عبر `shell.openExternal`.
