#!/bin/sh
# بعد أي تعديل بالإضافة أو بـ js/logic.js: ارفع version بالـ manifest وشغّل هاد
# الملفات بأول الـ zip بدون مجلد، عشان ما يطلع للمعلم مجلد جوّا مجلد ويختار الغلط
cd "$(dirname "$0")" && cp ../js/logic.js logic.js && rm -f allouh-extension.zip && zip -q allouh-extension.zip manifest.json logic.js content.js bridge.js page.js background.js icon.png
