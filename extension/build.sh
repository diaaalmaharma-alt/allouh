#!/bin/sh
# بعد أي تعديل بالإضافة أو بـ js/logic.js: ارفع version بالـ manifest وشغّل هاد
# الملفات بأول الـ zip بدون مجلد، عشان ما يطلع للمعلم مجلد جوّا مجلد ويختار الغلط
cd "$(dirname "$0")" && cp ../js/logic.js logic.js && rm -f allouh-ajyal.zip && zip -q allouh-ajyal.zip manifest.json logic.js content.js icon.png
