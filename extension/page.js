// أزرار الصفحات بأجيال ما بتنكبس إلا من داخل الصفحة نفسها. هاد كل شغله: يكبس رقم الصفحة اللي علّمناه
document.addEventListener('allouh-page', () => { const e = document.querySelector('[data-allouh-page]'); if (!e) return; e.removeAttribute('data-allouh-page'); if (/^[\d\u0660-\u0669]{1,2}$/.test((e.textContent || e.value || '').trim())) e.click(); });
