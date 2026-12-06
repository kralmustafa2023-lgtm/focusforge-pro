(function (global) {
  "use strict";

  const quotes = [
    { text: "Bir konuyu gerçekten öğrendiğini, onu kendi cümlelerinle açıklayabildiğinde anlarsın.", author: "Çalışma ilkesi", category: "Öğrenme" },
    { text: "Kısa bir tekrar, unutmanın hızını keser; düzenli tekrar bilgiyi kalıcılaştırır.", author: "Bilimsel çalışma ipucu", category: "Tekrar" },
    { text: "Bir soruda takıldığında cevaba bakmadan önce, bildiklerini kâğıda dök.", author: "Çalışma ipucu", category: "Aktif hatırlama" },
    { text: "Dikkatini dağıtan şeyi hatırlamak zorunda kalmamak için, onu çalışma alanından çıkar.", author: "Çalışma ipucu", category: "Odak" },
    { text: "Aralıklı çalışmak, aynı süreyi tek oturuma yığmaktan çoğu zaman daha verimlidir.", author: "Bilimsel çalışma ipucu", category: "Aralıklı tekrar" },
    { text: "Yanlış cevap, eksi puan değil; hangi bağlantının henüz kurulmadığını gösteren veridir.", author: "Çalışma ilkesi", category: "Geri bildirim" },
    { text: "Bir paragrafı bitirince dur: Ana fikri kitaba bakmadan söyleyebiliyor musun?", author: "Çalışma ipucu", category: "Aktif hatırlama" },
    { text: "Zor bir konuyu küçük sorulara böl; her yanıt bir sonraki adımı görünür kılar.", author: "Çalışma ilkesi", category: "Planlama" },
    { text: "Uyku, gün içinde öğrendiklerinin bellekte yerleşmesine yardım eder.", author: "Bilimsel çalışma ipucu", category: "Dinlenme" },
    { text: "Çalışma başlamadan hedefi küçült: Bu oturum sonunda hangi soruyu çözebileceksin?", author: "Çalışma ipucu", category: "Planlama" },
    { text: "Kendini sınamak, yalnızca ne bildiğini değil, neyi tekrar etmen gerektiğini de gösterir.", author: "Bilimsel çalışma ipucu", category: "Öz değerlendirme" },
    { text: "Tek seferde tek işe dönmek, zihne yeniden başlama maliyeti çıkarmaz.", author: "Çalışma ipucu", category: "Odak" },
    { text: "Konular arasında geçiş yapmak zorlayıcıdır; fakat benzer soru türlerini ayırt etmeyi öğretir.", author: "Bilimsel çalışma ipucu", category: "Karma alıştırma" },
    { text: "Notlarını kısaltmak yerine, onlardan sorular üret; cevapları sonra hatırla.", author: "Çalışma ipucu", category: "Aktif hatırlama" },
    { text: "İlerleme her zaman hız değildir; bazen aynı soruya daha iyi bir yöntem bulmaktır.", author: "Çalışma ilkesi", category: "Süreç" },
    { text: "Bir mola, dikkatini tazeler; dönüşte ilk adımı önceden belirlemek işe başlamayı kolaylaştırır.", author: "Çalışma ipucu", category: "Mola" },
    { text: "Öğrendiğini yeni bir örneğe uygula; bilgi, kullanıldıkça anlam kazanır.", author: "Çalışma ilkesi", category: "Uygulama" },
    { text: "Dikkat süren sınırlı bir kaynak; en zor işi zihnin en berrak olduğu ana koy.", author: "Çalışma ipucu", category: "Enerji yönetimi" }
  ];

  function getRandom() {
    return quotes[Math.floor(Math.random() * quotes.length)];
  }

  function getDaily() {
    const now = new Date();
    const dayKey = Number(`${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`);
    return quotes[dayKey % quotes.length];
  }

  function getNext(currentIndex) {
    const index = Number.isFinite(Number(currentIndex)) ? Math.trunc(Number(currentIndex)) : -1;
    return quotes[((index + 1) % quotes.length + quotes.length) % quotes.length];
  }

  global.FocusQuotes = { quotes, getRandom, getDaily, getNext };
})(window);
