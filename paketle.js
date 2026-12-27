// Uygulamayı tek dosyada toplar: node paketle.js  ->  gonderi-raporu.html
const fs = require('fs'), path = require('path');
const oku = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const html = oku('index.html').replace(/<script src="([^"]+)"><\/script>/g, (_, f) => '<script>' + oku(f).replace(/<\/script/gi, '<\\/script') + '</script>');
fs.writeFileSync(path.join(__dirname, 'gonderi-raporu.html'), html);
