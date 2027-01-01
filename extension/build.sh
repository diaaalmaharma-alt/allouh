#!/bin/sh
# بعد أي تعديل بالإضافة أو بـ js/logic.js: ارفع version بالـ manifest وشغّل هاد
cd "$(dirname "$0")" && cp ../js/logic.js logic.js && rm -f allouh-ajyal.zip && mkdir -p /tmp/zz/allouh-ajyal && cp manifest.json logic.js content.js icon.png /tmp/zz/allouh-ajyal/ && (cd /tmp/zz && zip -qr z.zip allouh-ajyal) && mv /tmp/zz/z.zip allouh-ajyal.zip && rm -rf /tmp/zz
