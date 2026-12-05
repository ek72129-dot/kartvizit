// Kartvizit metnini alanlara ayırır. OCR çıktısı dağınık olabileceği için
// her alan kendi kuralıyla aranır; bulunamayan alan boş bırakılır.
(function (root) {
  const TITLE = /(müdür|mudur|müdürü|yönetici|yonetici|uzman|mühendis|muhendis|direktör|direktor|koordinatör|koordinator|başkan|baskan|sorumlu|temsilci|danışman|danisman|şefi|\bşef\b|asistan|sekreter|satış|satis|pazarlama|satınalma|satinalma|genel\s+m|kurucu|ortak|sahibi|manager|director|engineer|specialist|sales|marketing|purchas|executive|officer|assistant|consultant|coordinator|representative|founder|owner|partner|president|\bceo\b|\bcfo\b|\bcoo\b|\bcto\b|head of|lead)/i;
  const COMPANY = /(a\.?\s?ş\.?|\ba\.s\.?|\bltd\.?|şti\.?|\bsti\b|san\.|tic\.|sanayi|ticaret|limited|anonim|holding|group|grup|\binc\.?|\bgmbh\b|\bs\.?p\.?a\.?|\bllc\b|\bco\.|corporation|şirketi|teknoloji|lojistik|otomotiv|endüstri|industry|makina|makine|elektrik|yapı|inşaat)/i;
  const ADDRESS = /(mah\.?|mahalle|cad\.?|cadde|sok\.?|sokak|\bsk\.?\b|bulvar|blv\.?|\bno\s*[:.]?\s*\d|kat\s*[:.]?\s*\d|daire|\bd\s*[:.]\s*\d|\bosb\b|organize|sanayi\s+sitesi|plaza|apt|posta\s*kodu|\b\d{5}\b|istanbul|i̇stanbul|ankara|izmir|i̇zmir|bursa|kocaeli|gebze|antalya|konya|adana|kayseri|sakarya|tekirdağ|manisa|turkey|türkiye|turkiye)/i;
  const FAX = /(fax|faks|\bf\s*[:.])/i;
  const EMAIL = /[A-Za-z0-9._%+-]+\s?@\s?[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
  const WEB = /\b((?:https?:\/\/)?(?:www\.)[a-z0-9.-]+\.[a-z]{2,}(?:\.[a-z]{2})?(?:\/\S*)?)/i;
  const PHONE = /(?:\+?\s?90[\s.\-)]*)?\(?0?\s?[1-9]\d{2}\)?[\s.\-]*\d{3}[\s.\-]*\d{2}[\s.\-]*\d{2}/g;
  const EXT = /(?:dahili|dah\.?|ext\.?|extension|\bx)\s*[:.]?\s*(\d{2,5})/i;

  function fmt(d) { // 10 hane: 5321234567 -> 0532 123 45 67
    return '0' + d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6, 8) + ' ' + d.slice(8, 10);
  }
  function tidy(s) { return s.replace(/\s+/g, ' ').replace(/^[\s|:;,.\-–—_]+|[\s|:;,\-–—_]+$/g, '').trim(); }
  function isNameLike(l) {
    const w = l.split(' ').filter(Boolean);
    if (w.length < 2 || w.length > 4) return false;
    if (/[0-9@/:]/.test(l)) return false;
    return w.every(x => /^[A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû.'-]+$/.test(x) && x.length > 1);
  }
  function titleCase(s) {
    return s.split(' ').map(w => w ? w.charAt(0).toLocaleUpperCase('tr') + w.slice(1).toLocaleLowerCase('tr') : w).join(' ');
  }


  const ILLER=["Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Aksaray", "Amasya", "Ankara", "Antalya", "Ardahan", "Artvin", "Aydın", "Balıkesir", "Bartın", "Batman", "Bayburt", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa", "Çanakkale", "Çankırı", "Çorum", "Denizli", "Diyarbakır", "Düzce", "Edirne", "Elazığ", "Erzincan", "Erzurum", "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane", "Hakkari", "Hatay", "Iğdır", "Isparta", "İstanbul", "İzmir", "Kahramanmaraş", "Karabük", "Karaman", "Kars", "Kastamonu", "Kayseri", "Kilis", "Kırıkkale", "Kırklareli", "Kırşehir", "Kocaeli", "Konya", "Kütahya", "Malatya", "Manisa", "Mardin", "Mersin", "Muğla", "Muş", "Nevşehir", "Niğde", "Ordu", "Osmaniye", "Rize", "Sakarya", "Samsun", "Şanlıurfa", "Siirt", "Sinop", "Sivas", "Şırnak", "Tekirdağ", "Tokat", "Trabzon", "Tunceli", "Uşak", "Van", "Yalova", "Yozgat", "Zonguldak"];
  const fold=s=>String(s||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');
  function ilIlce(addr){
    const res={Il:'',Ilce:''};if(!addr)return res;
    const parts=addr.split(/[,/\-–]| {2,}/).map(s=>s.trim()).filter(Boolean);
    for(let i=parts.length-1;i>=0;i--){
      const words=parts[i].replace(/\b\d{5}\b/g,' ').split(/\s+/).filter(Boolean);
      for(let j=words.length-1;j>=0;j--){
        const il=ILLER.find(x=>fold(x)===fold(words[j]));
        if(il){
          res.Il=il;
          const before=words.slice(0,j).filter(w=>!/^\d+$/.test(w));
          const w1=words[j-1]||'';
          if(before.length>2&&/^[A-Za-zÇĞİÖŞÜçğıöşü]{3,}$/.test(w1)&&!/^(mah|cad|sok|blv|bulvar|caddesi|sokak|mahallesi|bölgesi|bolgesi|sanayi|organize|sitesi|plaza|osb)$/i.test(w1))res.Ilce=w1;
          else if(before.length&&before.length<=2&&!/(mah|cad|sok|sk|no|kat|blv|d:)/i.test(before.join(' ')))res.Ilce=before.join(' ');
          else if(i>0){const prev=parts[i-1].replace(/\b\d{5}\b/g,'').trim();if(prev&&prev.split(/\s+/).length<=2&&!/(mah|cad|sok|sk\b|no|kat|blv|d:|\d)/i.test(prev))res.Ilce=prev}
          if(res.Ilce)res.Ilce=res.Ilce.split(' ').map(w=>w.charAt(0).toLocaleUpperCase('tr')+w.slice(1).toLocaleLowerCase('tr')).join(' ');
          return res;
        }
      }
    }
    return res;
  }

  function parseCard(text) {
    const out = { Ad: '', Soyad: '', Sirket: '', Unvan: '', Telefon: '', Dahili: '', SabitHat: '', Eposta: '', Adres: '', Il: '', Ilce: '', Web: '' };
    let lines = String(text || '').split(/\r?\n/).map(tidy).filter(l => l.length > 1);
    const used = new Set();

    // E-posta
    for (const [i, l] of lines.entries()) {
      const m = l.match(EMAIL);
      if (m) { out.Eposta = m[0].replace(/\s/g, '').toLowerCase(); used.add(i); break; }
    }
    // Web
    for (const [i, l] of lines.entries()) {
      const m = l.replace(EMAIL, '').match(WEB);
      if (m) { out.Web = m[1].toLowerCase(); if (!/[a-zçğıöşü]{4,}\s/i.test(l.replace(m[0], ''))) used.add(i); break; }
    }
    if (!out.Web && out.Eposta) {
      const dom = out.Eposta.split('@')[1];
      if (dom && !/(gmail|hotmail|yahoo|outlook|icloud|yandex|live|msn)\./.test(dom)) out.Web = 'www.' + dom;
    }
    // Telefonlar
    const cep = [], sabit = [];
    for (const [i, l] of lines.entries()) {
      const ms = l.match(PHONE);
      if (!ms) continue;
      used.add(i);
      const ext = l.match(EXT);
      if (ext && !out.Dahili) out.Dahili = ext[1];
      if (FAX.test(l) && !/(tel|gsm|cep|mobile|phone|\bt\s*[:.])/i.test(l)) continue;
      for (const raw of ms) {
        let d = raw.replace(/\D/g, '');
        if (d.startsWith('90') && d.length >= 12) d = d.slice(2);
        if (d.startsWith('0')) d = d.slice(1);
        if (d.length !== 10) continue;
        const f = fmt(d);
        (d.startsWith('5') ? cep : sabit).includes(f) || (d.startsWith('5') ? cep : sabit).push(f);
      }
    }
    if (!out.Dahili) for (const l of lines) { const m = l.match(EXT); if (m) { out.Dahili = m[1]; break; } }
    out.Telefon = cep.join(' / ');
    out.SabitHat = sabit.join(' / ');

    // Adres
    const addr = [];
    lines.forEach((l, i) => { if (!used.has(i) && ADDRESS.test(l) && !EMAIL.test(l)) { addr.push(l); used.add(i); } });
    out.Adres = addr.join(', ');
    Object.assign(out, ilIlce(out.Adres));

    // Unvan
    for (const [i, l] of lines.entries()) {
      if (used.has(i)) continue;
      if (TITLE.test(l) && l.split(' ').length <= 7) { out.Unvan = l; used.add(i); break; }
    }
    // Şirket
    for (const [i, l] of lines.entries()) {
      if (used.has(i)) continue;
      if (COMPANY.test(l)) { out.Sirket = l; used.add(i); break; }
    }
    // Ad Soyad: kalan satırlardan isme benzeyen ilk satır
    let nameIdx = -1;
    for (const [i, l] of lines.entries()) { if (!used.has(i) && isNameLike(l)) { nameIdx = i; break; } }
    if (nameIdx >= 0) {
      used.add(nameIdx);
      let n = lines[nameIdx];
      if (n === n.toLocaleUpperCase('tr')) {
        const w = n.split(' '); // TAMAMI BÜYÜK: ad title-case, soyad büyük kalır
        out.Soyad = w.pop(); out.Ad = titleCase(w.join(' '));
      } else {
        const w = n.split(' ');
        const last = w[w.length - 1];
        out.Soyad = w.pop(); out.Ad = w.join(' ');
        if (last === last.toLocaleUpperCase('tr')) out.Soyad = last;
      }
    }
    // Şirket bulunamadıysa: kalan satırlardan büyük harfli / en uzun olan
    if (!out.Sirket) {
      const rest = lines.filter((l, i) => !used.has(i) && !/[@]/.test(l) && l.length >= 3);
      const caps = rest.find(l => l === l.toLocaleUpperCase('tr') && /[A-ZÇĞİÖŞÜ]{3,}/.test(l));
      out.Sirket = caps || '';
    }
    if (!out.Sirket && out.Web) {
      const base = out.Web.replace(/^www\./, '').split('.')[0];
      out.Sirket = base ? base.toLocaleUpperCase('tr') : '';
    }
    return out;
  }
  root.parseCard = parseCard;
  if (typeof module !== 'undefined') module.exports = { parseCard };
})(typeof window !== 'undefined' ? window : globalThis);
