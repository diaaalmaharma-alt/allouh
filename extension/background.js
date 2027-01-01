// العلامات بتنحفظ بذاكرة المتصفح المؤقتة بس، وبتنمسح لما يتسكّر
chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' });
