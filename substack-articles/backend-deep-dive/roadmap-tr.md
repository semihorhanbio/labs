# Backend Mühendisliği CRUD’dan Fazlasıdır: Yazı Serisinde İzlenicek Yol Haritası

**Backend geliştirmeyi belirli bir kütüphane yada dil çerçevesinde öğrenmek neden kör noktalar yaratır ve temelden başlamak sizi nasıl daha iyi bir mühendis yapar bu seri boyunca bunu göreceğiz**

Bugün backend mühendisliğini öğrenmeye oturursanız eğitim içeriği bulmakta zorlanmazsınız. Karşınıza *fazlasıyla* çok içerik çıkar: binlerce makale, kurs ve paylaşım; ancak bunların nasıl bir araya geldiğini ya da gece saat 2’de sitenizin trafiğini aniden arttığında gerçekte neyin önemli olduğunu anlatan rehber pek yoktur. Çoğu geliştirici parçaları üniversite veya bootcamp programlarından, deneme yanılmadan, açık kaynak kodlarını inceleyerek ve yıllar içinde edinilen ekip bilgisinden bir araya getirir.

Bir başka tuzak da **çerçeve (framework) sınırları içinde öğrenmeye başlamak**. Express, Spring Boot ya da Ruby on Rails ile başlayıp her soruna tek bir dilin ve ekosistemin merceğinden bakmak kör noktalar yaratır. Ekibiniz performans için Rails’ten Go’ya geçerse, bildiklerinizin ne kadarının sistem bilgisinden çok sözdiziminden ibaret olduğunu kısa sürede görürsünüz.

Bu nedenle Substack’te **Backend Deep Dive** dizisini başlatıyorum: yüzeysel CRUD örnekleri yerine kitaplardan, gerçek yazılım projelerinde ve açık kaynak kod tabanlarından beslenen; gerçek backend sistemlerinin nasıl çalıştığını temel ilkelerden başlayarak adım adım ele alan bir seri hazırlaıyorum.

---

## Her Konuda Nasıl İlerleyeceğiz?

Backend mühendisliği yalnızca birkaç SQL sorugusu yazıp endpoint'lere bağlamak değildir; güvenilir, ölçeklenebilir, hata toleranslı, bakımı kolay ve verimli sistemler kurmaktır. Bu seri boyunca her konuya şu açılardan yaklaşacağız:

* **Zihinsel modeller ve işleyiş:** Yalnızca sorunsuz senaryodaki API kullanımını değil, perde arkasında gerçekten neler olduğunu inceleyeceğiz.
* **Kalıplar yerine o tercihlerin nedeni:** Ekiplerin bir biçimi, protokolü ya da topolojiyi diğerine neden tercih ettiğini açıklayacağız.
* **Hata senaryoları ve güvenlik:** Uç vakaları(edge case), uygulamanızı nasıl koruyacağınızı ve sistemlerin tamamen çökmek yerine nasıl kısıtlı çalışabileceğini ele alacağız.
* **Aktarılabilirlik:** Dil veya bulut sağlayıcısı değiştiğinde de geçerliliğini koruyan kavramlara odaklanacağız.

---

## Kapsamlı Yol Haritası

Seri boyunca ayrıntılarına ineceğimiz konuların baştan sona haritası şöyle:

* **Sistemlere Genel Bakış ve Ağın İşleyişi**
  * Tarayıcıdan başlayıp ağ geçitleri, güvenlik duvarları ve internet yönlendirmesi üzerinden uzak bir sunucuya (ör. AWS) ulaşan ve geri dönen uçtan uca istek yaşam döngüsü.

* **HTTP ve Aktarım Mekanizmaları**
  * Ham iletiler; başlıklar (istek, gösterim, genel ve güvenlik); yöntemler (`GET`, `POST`, `PUT`, `DELETE`) ve anlamları; CORS (basit ve ön kontrol akışları); durum kodları; önbellekleme (`ETag`, `Max-Age`); HTTP/1.1, HTTP/2 ve HTTP/3; içerik uzlaşımı; kalıcı bağlantılar; sıkıştırma (`gzip`, `deflate`, Brotli) ve TLS/HTTPS.

* **Yönlendirme ve API Sürümleme**
  * URL’den işleyiciye(handler/controller) eşleme; yol ve sorgu parametreleri; statik, dinamik, iç içe, hiyerarşik, tümünü yakalayan ve düzenli ifade tabanlı rotalar(routing); sürümleme stratejileri(api versioning) ve kullanımdan kaldırma; rota gruplama; güvenlik ve eşleştirici performansı.

* **Serileştirme ve Serileştirmeyi Çözme**
  * Ağ veri biçimleri (JSON, XML ve Protobuf gibi ikili biçimler); dil düzeyindeki eşlemeler; iç içe yapılar; tarihler ve saat dilimleri; özel serileştiriciler; şema doğrulama; ekleme saldırıları ve bozuk yükler gibi güvenlik riskleri; okunabilirlik ile aktarım hızı arasındaki ödünleşimler.

* **Kimlik Doğrulama ve Yetkilendirme**
  * Durum tutan ve durum tutmayan kimlik doğrulama; Basic ve Bearer belirteçleri; oturumlar; JWT’ler; çerezler; OAuth; OpenID Connect; API anahtarları; çok faktörlü kimlik doğrulama (MFA); salting ve hashing; ABAC/RBAC/ReBAC; çerez, CSRF, XSS ve MITM savunmaları; denetim günlükleri; hata ayrıntılarını gizleme ve zamanlama saldırılarını azaltma.

* **Doğrulama, Dönüştürme ve Normalleştirme**
  * Sözdizimi, anlam ve tür doğrulaması; istemci ile sunucu sınırları; ilk hatada durdurma işlem hatları; tür dönüştürme; tarihler; boşluk temizleme ve harf biçimi düzenleme; arındırma(sanitization); alanlar arası, koşullu ve zincirleme kurallar; toplu veya ayrıntıları gizlenmiş hatalar ve performans.

* **Ara Katman(Middleware) İşlem Hatları**
  * İstek öncesi ve yanıt sonrası görevler; zincirleme ve `next`; işlemi erken sonlandırma (ör. 404); sıralama (günlükleme, kimlik doğrulama, doğrulama, yönlendirme ve hata işleme); güvenlik, CORS, istek hızı sınırlama, sıkıştırma ve gövde ayrıştırma ara katmanları; ek yükü denetleme.

* **İstek Bağlamı ve Yaşam Döngüleri**
  * İstek kapsamlı meta veriler; kullanıcı/oturum enjeksiyonu; istek ve izleme (trace) kimlikleri; zaman aşımları ve iptal sinyalleri; bellek sızıntılarını önlemek için temizlik ve sıkı bağımlılıktan kaçınma.

* **İşleyiciler, Denetleyiciler ve REST Tasarımı**
  * MVC, işleyici, denetleyici ve hizmet sorumlulukları; CRUD eşlemeleri; pagination, arama, sıralama ve filtreleme; yük içeriğinin düzeni; OpenAPI ile uyumlu tasarım; tutarlı durum ve hata yanıtları.

* **Veritabanları ve Veri Bütünlüğü**
  * İlişkisel ve ilişkisel olmayan veritabanlarının ödünleşimleri; ACID ve CAP; sorgular ve birleştirmeler; şema tasarımı; dizinleme; sorgu iyileştirme; önbellekleme; bağlantı havuzları; kısıtlar, işlemler ve eşzamanlılık; ORM ödünleşimleri ve geçişler.

* **İş Mantığı Katmanı (Business Logic Layer)**
  * Sunum, iş mantığı ve veri erişimini birbirinden ayırma; alan modelleri; kurallar; hizmet sınırları; SOLID ve sorumlulukları ayırma alışkanlıkları; hataların katmanlar arasında aktarılması.

* **Önbellekleme Mimarileri**
  * Bellek, tarayıcı ve veritabanı önbellekleri; cache-aside, write-through, write-behind/back ve read-through yaklaşımları; LRU/LFU/TTL/FIFO çıkarma stratejileri; geçersiz kılma; L1/L2 ve hiyerarşik katmanlar; önbellek hit ve miss oranlarını iyileştirme.

* ** E-posta, Kuyruklar ve Zamanlama**
  * E-postaların yapısı ve kişiselleştirilmesi; üreticiler, aracılar, tüketiciler ve arka uç sistemler; iş zincirleri, üst/alt işler ve gruplar; yeniden denemeler; önceliklendirme; hız sınırlama; yedekleme ve bakım işleri.

* **Arama ve Dizinleme (Elasticsearch)**
  * Ters dizinler; TF-IDF; bölümler ve parçalar; eşlemeler; çözümleyiciler; alaka puanlama; ağırlıklandırma; sayfalama; filtreleme, toplama ve yaklaşık arama; Kibana; toplu işleme ve joker karakter tuzaklarından kaçınma.

* **Hata Yönetimi ve Yapılandırma Yönetimi**
  * Sözdizimi, çalışma zamanı ve mantık hataları; ilk hatada durma veya zarifçe kısıtlı çalışma; genel hata işleyicileri; Sentry/ELK uyarıları ve uyarı yorgunluğunu önleme; ortam değişkenleri, dosyalar ve gizli bilgileri koruma.

* **Loglama, Monitoring ve Gözlemlenebilirlik**
  * Loglar, metrikler ve trace; yapılandırılmış loglama; düzeyler; saklama süreleri; kişisel verileri ayıklama; Prometheus/Grafana ve uygunluk(compliance).

* **Graceful Shutdown ve Temel Güvenlik**
  * `SIGTERM`/`SIGINT` sinyallerini işleme; devam eden isteklerin tamamlanmasını bekleme; bağlantı havuzlarını ve dosyaları kapatma; katmanlı savunma; en az yetki ilkesi; girdi/çıktı savunmaları ve güvenlik izleme.

* **Ölçekleme, Performans ve Eşzamanlılık**
  * Gecikme ile kaynak kullanım oranı; N+1 sorguları; yığınlama; sızıntıları önleme; profil çıkarma; erken optimizasyondan kaçınma; G/Ç ağırlıklı eşzamanlılık ile CPU ağırlıklı paralellik.

* **Nesne Depolama, Gerçek Zamanlı İletişim ve Kalite**
  * S3 tarzı depolama; parçalara bölme ve akış; çok parçalı yüklemeler; WebSocket’ler; SSE; pub/sub; birim, entegrasyon, uçtan uca, yük ve güvenlik testleri; TDD; CI denetimleri; döngüsel karmaşıklık; bakım yapılabilirlik endeksi ve Twelve-Factor App.

* **OpenAPI, Webhook’lar ve DevOps Temelleri**
  * Önce belirtim yaklaşımı; Swagger/OpenAPI 3.x; kod üretimi; webhook ile yoklama karşılaştırması; imzalar; yeniden denemeler; yerel tünelleme (ör. ngrok); Stripe/GitHub/Slack/Twilio örüntüleri; CI/CD; kod olarak altyapı (IaC); Docker; Kubernetes; yatay ve dikey ölçekleme; mavi-yeşil ve kademeli dağıtımlar.

---

## Sırada Ne Var?

1. konu, teknik seriyi **istek yaşam döngüsünün büyük resmine** bakarak başlatacak. Tek bir tarayıcı isteğini DNS ve ağ geçişlerinden sunucuya, oradan da geri dönüşüne kadar izleyeceğiz.

