# Akdeniz GGJ Bingo

GG Lab · Akdeniz Global Game Jam için **fotoğraf kanıtlı görev bingosu**. Katılımcılar QR kodu okutur,
**adını ve ekibini yazar** (şifre, hesap yok) ve kartı açılır. Bir görevi yaptıklarında **"Yaptım"** derler;
görev fotoğraf ya da video istiyorsa onu da **ilgili kutuya yüklerler**. Organizasyon ekibinden **görevli** rolündeki kişiler fotoğrafa bakıp gerçekten yapılıp
yapılmadığını kontrol eder, onaylar ya da reddeder; kimin onayladığı kayda yazılır. 5'li bir hattı **yatay, dikey ya da çapraz** (her yönde) tamamlayan
ve hattındaki tüm fotoğrafları onaylanan oyuncu kazananlar listesine girer.

Sistem mantığı [huseyinceykel/icebreaker-bingo](https://github.com/huseyinceykel/icebreaker-bingo)
(MIT) projesinden uyarlandı: Google girişi, Firestore güvenlik kurallarıyla sunucu tarafında doğrulama,
canlı yönetici paneli, kazananlar ekranı, CSV. Kod girme yerine **fotoğraf + yönetici onayı** akışı kuruldu.
Görsel dil [gglabakdeniz.com](https://gglabakdeniz.com) ile aynı: lacivert zemin, logo turuncusu, Oswald /
Space Grotesk / Inter, kesik köşeli HUD butonları, blueprint ızgarası.

## Nasıl oynanır?

1. Oyuncu QR'ı okutur ve **Google ile katıl** der. **Google'sız giriş yoktur**: kurallar da yalnızca Google ile
   (e-postası doğrulanmış) giriş yapan oyuncunun profil açmasına, görev yüklemesine ve kuleye yazmasına izin verir.
   İlk girişte avatarını seçer; **adını, soyadını, takma adını ve ekibini** yazar (hepsi zorunlu; ad Google'dan dolu gelir), KVKK onayını verir. Kulede ve kutlamalarda yalnızca **takma ad** görünür, ad-soyadı yalnızca görevliler görür (panel, CSV, ödül masası). Bilgileri eksik eski bir hesap girerse önce "Bilgilerini tamamla" formu çıkar; tamamlamadan görev gönderemez (sunucu kuralı da reddeder)
   (onaysız profil açılamaz). Kart Google hesabına bağlıdır: başka telefondan aynı hesapla girince aynı kart açılır.
   Eski sürümden kalan Google'sız (anonim) oturumlar açılışta kapatılır ve oyuncuya Google ile girmesi söylenir.
2. Karttan bir göreve dokunur, görevin tam metnini görür.
3. Görevi yapar ve **"Yaptım! Onaya gönder"** der. Ne yükleneceğini görevin türü belirler:
   - ✋ **Görevli kontrolü** (5 görev: commit yorumu, senkron esneme, gizli kedi/ördek, çöp basketi, bakışma yarışı):
     dosya yok, görevli yerinde bakıp onaylar.
   - 📷 **Fotoğraf** / 📱 **Ekran görüntüsü** (14 görev): fotoğraf yüklemeden gönderilemez.
   - 🎬 **Video** (6 görev): videonun kendisi yüklenir (en fazla 50 MB / 30 sn). Video yükleme kapalıysa bağlantı eklenir
     ya da görevli yerinde ister.
   - **SARI** görevlerde (11 adet: Kodsal 3, Ekipsel 2, Icebreaker 1, Sosyal Medya 5) ayrıca Instagram kullanıcı adı ve `@akdenizgamejam` etiketli story onayı istenir. Eksik bir şey varsa (fotoğraf, video, Instagram adı, story onayı) gönder düğmesi kilitli kalır ve altında neyin eksik olduğu yazar; sunucu kuralları da eksik gönderimi reddeder.
   Görevlerin türü yönetici panelinde **Görevler → Düzenle → Kanıt türü**'nden değiştirilebilir.
4. Kutu ⏳ **onay bekliyor** olur. Görevli onaylayınca ✓, reddederse ✕ ve sebebi görünür.
   Oyuncu hiçbir durumda kendi görevini onaylayamaz (güvenlik kuralı).
   Reddedilen ya da bekleyen görev geri alınıp yeniden yüklenebilir. Onaylanan görev kilitlenir.
5. Bir hat dolunca "BINGO! Onay bekleniyor" yazar. Hattın tamamı onaylanınca **kazanan** olur.

## Siteye giriş: QR ve kısa link

Giriş sayfasının sağında **katılım QR'ı** ve altında sitenin **kısa adresi** (ör. `bingo.gglabakdeniz.com`) durur:

- 📱 Telefonla gelen kamerayla okutur.
- 💻 Bilgisayardan girecek olan adresi tarayıcıya yazar; adrese tıklamak linki kopyalar.
- **⛶ Büyük ekranda göster**: QR ve adres tam ekran olur; projeksiyona/TV'ye yansıtmak için.
- Telefonda QR kutusu yer kaplamasın diye gizlenir; yerine **📲 Arkadaşına QR'ı göster** düğmesi çıkar
  (oyuncu telefonundaki QR'ı yanındakine okutur).
- Masalara asılacak baskı için: **Yönetim → Ayarlar & QR → Yazdır / PNG indir**.

QR her zaman sitenin açıldığı adresi gösterir. Yerel denemede bu `localhost:5173` olur ve telefondan açılmaz;
yayındaki sitede doğru adres çıkar.

## Tanıtım, avatar ve Bingo Kulesi

- **Kart dizilimi:** görevler `ggj 27 bingo.docx` dosyasındaki 5 kategoriden (KODSAL, EKİPSEL, ICEBREAKER, VIDEO CHALLENGE, SOSYAL MEDYA) 5'er tane. Kart öyle dizildi ki 12 hattın (5 satır, 5 sütun, 2 çapraz) **her birinde** her kategoriden tam bir görev ve en az **2 SARI (Instagram story)** görev var; yani oyuncu hangi yönde bingo yaparsa yapsın aynı karışımı yapar. Birim testi bunu denetler; yeni dizilim gerekirse `node scripts/arrange-card.mjs cikti.txt`. Bingo yolu 12 hat olduğundan oyuncular bingoya daha çabuk ulaşır; ödül sayısını buna göre belirleyin.
- **İlk giriş:** QR'ı okutan ya da linki açan herkese 5 adımlık bir tanıtım açılır: hoş geldin, bingo kuralı (5 satır, 5 sütun ve 2 çapraz, toplam 12 hat; animasyonla gösterilir), görev türleri, kule, son adımda **avatar oluşturma** (48 karakter, 26 renk ve renk geçişi, 19 aksesuar (emoji değil, avatara göre çizilmiş vektör; kafaya, kulağa ya da göze tam oturur, her cihazda aynı görünür), 6 çerçeve şekli, 12 rozet; 🎲 rastgele) ve ad/ekip. İlk sürümdeki avatarlar aynen geçerlidir. Tanıtım tekrar açılabilir: giriş sayfasındaki "Nasıl oynanır?" ya da uygulamadaki **?** düğmesi.
- **Bingo Kulesi (🏰 Kule sekmesi):** herkes açabilir. Onaylanan her bingo hattı avatarı bir kat yukarı taşır. Kule **Başlangıç + 5 kat**; 5. kat zirve (5. bingodan sonraki hatlar kat eklemez). Katlar ve sıralama **canlı** güncellenir, biri bingo yapınca herkesin ekranında **kutlama** çıkar (aşağıya bakın). Kule **2D** (kat listesi) ya da **3D** gösterilebilir; seçim cihazda saklanır, varsayılan 2D.
- **3D kule (kağıt bebek):** avatarlar kartondan kesilmiş figürler gibi katlarda durur, hep kameraya döner. Parmakla/fareyle çevrilir, iki parmakla yakınlaşılır; avatara dokununca ad, ekip ve sıra çıkar; **📍 Beni bul** kamerayı oyuncunun önüne getirir; **⟲ Ortala** (ya da kuleye çift dokunma/tıklama) bütün kuleyi yeniden tam kadraja alır. Dokunulmadan bırakılırsa kamera bir süre sonra (sahne modunda 5 sn, normalde 12 sn) kendiliğinden ana görünüme döner. Geçişler gerçek zamana bağlı, yavaş telefonda da yaklaşık 1 saniyede biter. Biri bingo yapınca avatarı bir üst kata zıplayarak çıkar. 3D kısmı yalnızca açılınca indirilir (~145 KB); 3D desteklemeyen cihazda düğme görünmez, hata olursa 2D'ye döner.
- **📺 Sahne modu:** projeksiyon / büyük TV için. Kule sekmesinde düğmeye basınca tam ekran 3D kule kendiliğinden döner, yanında canlı sıralama durur; kutlamalar da bu ekranda görünür. Sahne bilgisayarında herhangi bir oyuncu ya da yönetim hesabıyla açılabilir.
- **Sıralama:** önce hat (kat) sayısı; eşitlikte o kata **ilk ulaşan** önde (hattın son görevinin gönderilme saati). Oyun **bireyseldir**; ekip yalnızca ad altında bilgi olarak görünür, ekip sıralaması yoktur.
- **Bingo kutlaması:** ilk bingo ve zirve (5. kat) için tam ekran "BİNGO!" (avatar, ad, konfeti, kısa ses, Android'de titreşim); 2.–4. bingolar için üstten kayan küçük şerit. Aynı anda birden fazla kişi onaylanırsa tek ekranda "N kişi bingo yaptı!" olarak toplanır. Oyuncunun kendi bingosunda "SEN BİNGO YAPTIN!" görünür. Ses tarayıcı kuralı gereği kullanıcı sayfaya bir kez dokunduktan sonra çalar; iPhone titreşimi desteklemez.
- **Kutlamayı kapatma:** üst bardaki **🎉 Kutlama açık / 🔕 kapalı** düğmesi (her sekmede görünür) ve tanıtımın kule adımındaki anahtar. Kapatınca başkalarının kutlamaları gösterilmez; kendi bingon yine kutlanır. Tercih o cihazda saklanır.
- Kule bilgisi herkese açık `board/{uid}` belgesinde durur (ad, ekip, avatar, hat sayısı). Oyuncu yalnızca adını/ekibini/avatarını yazabilir; ilerlemeyi yalnızca görevliler (onay sırasında otomatik) yazar, yani kimse kendini yukarı taşıyamaz.

## Kapasite (70 katılımcı)

| Kaynak | Sınır | 70 kişi için tahmin |
|---|---|---|
| Fotoğraf | 1080 px, ≤ 400 KB (kural: 420 KB) | 70 × ~14 foto ≈ 400 MB |
| Video | ≤ 50 MB ve ≤ 30 sn | 70 × 6 en kötü ≈ 21 GB; gerçekte çok daha az |
| Metin | not 280 karakter, ad 80, ekip 60, görevli notu 200 (kurallarla zorunlu) | birkaç MB |
| Firestore okuma | Spark: 50k/gün | canlı kule + panel ile günde ~100–200k |

> **Karar (etkinlik planı):** ücretsiz Spark planında kalınıyor. Bu durumda video dosyası yüklenmez (`VITE_VIDEO_UPLOAD=false`), fotoğraflar Firestore'da durur. Asıl risk **günlük okuma kotası** (50 bin): aşılırsa Firestore o gün yeni okuma/yazmayı reddeder ve site etkinlik ortasında durabilir. Etkinlikten önce gerçek projede prova ve yük testi (`scripts/simulate-70.mjs`) şart; kota yetmezse Blaze + bütçe uyarısı ya da okuma azaltma gerekir.

Öneri: **Blaze** planına geçip düşük bir **bütçe uyarısı** koyun (ör. 5 $). Bu boyutta fatura genelde 0–2 $ arasıdır; Spark'ta okuma kotası etkinlik gününde dolabilir. Firestore çevrimdışı önbellek açıktır; yeniden açılan sayfalar her şeyi baştan okumaz.

Emülatörde 70 kişilik yük denemesi: `node scripts/simulate-70.mjs` (silmek için `--sil`).

## Ödül, ekipler ve KVKK

- **Ödül:** oyuncu ilk bingosunu yapınca kartının en üstünde "🏆 BİNGO! Ödülünü almak için organizasyon masasına gel" kartı ve **4 haneli kod** çıkar (I, O, 0, 1 gibi karışan karakterler yok). Görevli Kazananlar sekmesindeki ödül masasında kodu yazıp ödülü verir; kayıt `prizes/{uid}` belgesine düşer. Kurallar ödülü yalnızca görevlinin, yalnızca en az bir bingosu olan oyuncuya vermesine izin verir. Ödül sayısı ayarlıysa ilk N bingo dışındakiler "Bingo yaptın, ödüller ilk N kişiye" görür.
- **Ekipler:** yönetim ekip listesi girerse giriş ekranında ve tanıtımda ekip **listeden seçilir** (yazım farkıyla bölünme olmaz). Ekip zorunludur. Ekip doluysa (varsayılan 5) form hata verir ve oyuncu başka bir ekip seçer; sonradan kartındaki avatarına dokunarak ekibini değiştirebilir (listede doluluk "4/5" diye görünür). Aynı saniyede iki kişi son yere yazılırsa sınır 1 kişi aşılabilir; 
- **Sürpriz ödül:** sitede ödülün ne olduğu yazmaz, her yerde "sürpriz ödül" denir (Steam anahtarı, sponsor ekipmanı vb. masada açıklanır). Kod, ödül masası ve kalan ödül sayacı aynen çalışır.
- **Uygunsuz içerik ve hile önlemleri (katmanlı):**
  1. **Yazı filtresi** (`src/moderation.js`): ad, soyad, takma ad, ekip, görev notu ve Instagram adında küfür / nefret ifadesi ile bağlantı, e-posta, telefon engellenir ("s1kt1r", harf aralığı gibi kaçamaklar da yakalanır; "Amina", "Sıkıntı" gibi masum sözcükler engellenmez, birim testi denetler). **Sınırı:** kelime listesi istemcide çalışır ve kapsamlı değildir; amaç kaza ve kolay kötüye kullanımı önlemektir. Kuralları atlayıp doğrudan Firebase'e yazmaya çalışan kişiye karşı sunucu tarafı kelime denetimi yoktur; bu yüzden aşağıdaki görevli araçları vardır.
  2. **Kimlik zorunlu:** yalnızca doğrulanmış Google hesabı oyuncu olabilir; ad, soyad, takma ad ve ekip boş olamaz (sunucu kuralı da zorunlu kılar).
  3. **Görevli araçları:** incelemede hazır ret sebepleri (uygunsuz içerik, aynı fotoğraf, görevle ilgisiz, bulanık, story yok, yanımda tekrar yap); **aynı fotoğraf** başka görevde ya da başka oyuncuda yüklenmişse inceleme penceresinde ⚠️ uyarısı (fotoğrafın SHA-256 parmak izi `hash` alanında saklanır; yalnızca birebir aynı dosyayı yakalar, kırpılmış ya da yeniden çekilmiş fotoğrafı yakalamaz); **🚫 Oyuncuyu engelle**: oyuncu yeni görev gönderemez (sunucu kuralı), kuleden gizlenir, kazananlar listesi ve ödül masasına girmez, ekranında açıklama çıkar; engel tek tıkla kaldırılır (Oyuncular sekmesi ya da inceleme penceresi).
  4. **Kanıt gerekli:** fotoğraf/video isteyen görev kanıt olmadan, SARI görev story onayı ve Instagram adı olmadan gönderilemez; görevler görevlilerce onaylanır.
- **📢 Duyuru:** Ayarlar sekmesinde yazılan mesaj (en çok 300 karakter), siteyi açık tutan tüm telefon ve bilgisayarlarda pop-up olarak çıkar (cihaz kısa titrer); her duyuru bir cihazda bir kez gösterilir, sonradan girenler de görür. "Yayındaki duyuruyu kaldır" ile geri çekilir. Yalnızca yöneticiler (görevliler değil) gönderebilir.
- **Video sınırı görünürlüğü:** video yükleme açıkken görev penceresinde "en fazla 30 saniye ve 50 MB" her zaman yazar (yüklemeden önce), panelde İnceleme üstünde ve Ayarlar'da da görünür. Yükleme kapalıyken panel bunu da yazar.
- **Saklama süresi: 60 gün.** Aydınlatma metni ve temizlik düğmesi uyarısı 60 gün der; etkinlikten sonra en geç 60 gün içinde **🧹 temizlik** çalıştırılmalıdır.
- **KVKK:** kart açılmadan önce **aydınlatma metni** onayı istenir (onay zamanı profilde `consentAt` olarak saklanır). Metin `src/components/ui.jsx` içindeki `PrivacyText`; kurumunuzun hukuki metniyle değiştirin. Metin, dosyaların etkinlikten sonra **30 gün içinde silineceğini** söylüyor: Ayarlar sekmesindeki temizlik düğmesini unutmayın.

## Roller

| Rol | Nasıl girer | Ne yapabilir |
|---|---|---|
| **Oyuncu** | QR → ad + ekip (giriş yok) | Kendi kartını görür, görev gönderir, onaylanmamış görevini geri alır |
| **Organizasyon ekibi** | **🔒 Yönetim** → ortak kullanıcı adı + şifre | Tüm fotoğraf/videoları görür, **onaylar / reddeder**, oyuncular, kazananlar, görevler, ayarlar, QR |

### Yönetim girişi (kullanıcı adı + şifre)

Her ekranın üstünde **🔒 Yönetim** düğmesi vardır. Organizasyon ekibinin hepsi **aynı kullanıcı adı ve şifreyle** girer.

- Kullanıcı adı `.env` → `VITE_ADMIN_USERNAME` (varsayılan `gglabakdeniz`). Büyük/küçük harf ve boşluk önemsizdir:
  "ggLab Akdeniz" de "gglabakdeniz" de olur.
- **Şifre hiçbir dosyada ve sitenin kodunda yoktur.** Firebase Authentication'da (şifrelenmiş olarak) saklanır;
  hesap Firebase konsolundan açılır (Kurulum 4). Kodda yalnızca kullanıcı adı bulunur.
- Firebase'de bu hesap `<kullaniciadi>@panel.gglabakdeniz.com` e-postasıyla görünür (gerçek bir posta kutusu değil).
- Girişte isteğe bağlı **"Adın"** yazılır: herkes aynı hesabı kullandığı için onaylarda "onaylayan" olarak bu ad görünür
  (o cihazda hatırlanır).
- Şifre **Yönetim → Ayarlar & QR → Yönetim şifresini değiştir**'den değiştirilir (mevcut şifre istenir).
  Değişince diğer cihazlar en geç 1 saat içinde yeniden giriş ister; yeni şifreyi ekibe iletin.
- Hatalı şifrede "Kullanıcı adı veya şifre hatalı" çıkar; çok sayıda hatalı denemede Firebase girişi bir süre kilitler.
- Oyuncu kartı açıkken 🔒 Yönetim'e basılırsa uyarı çıkar (kart Google'a bağlı değilse o cihazda kaybolur).
- Çıkış her zaman sitenin kendi onay penceresiyle sorulur (Instagram/WhatsApp içi tarayıcılar `confirm()` penceresini
  engellediği için çıkış daha önce çalışmıyordu).

Güvenlik kuralları bu hesabı yalnızca **şifreyle giriş yapılmışsa** ve **tam bu kullanıcı adıysa** yönetici sayar;
başka bir şifreli hesap ya da aynı e-postayla Google'dan gelen biri paneli açamaz. Her onay/ret kaydında
`reviewedBy`, `reviewerName` (girişte yazılan ad) ve `reviewedAt` bulunur.

İsteğe bağlı: `.env` → `VITE_ADMIN_EMAILS`'e yazılan Google e-postaları da (ör. şifre unutulursa yedek olarak)
giriş sayfasındaki **Google ile katıl** ile girip paneli açabilir. Görevli olarak eklenen Google hesapları
oyuncu kartı açmadan panele girer; isterse **Kartım** sekmesinden katılım formunu doldurup oynayabilir.

## Yönetici paneli

| Sekme | Ne yapar |
|---|---|
| **İnceleme** | Bekleyen gönderi kuyruğu. **Akıllı sıra:** onaylanınca oyuncunun **ilk bingosunu** tamamlayacak gönderiler (🏆) en üstte, sonra yeni bir bingo tamamlayacaklar (⚡), sonra en eski gönderi. Tıkla, büyük gör, **Onayla / Reddet** (sebep notu ile); klavyeyle **O** onayla, **R** reddet, **→** atla. İşlemden sonra sıradaki otomatik açılır. Onaylı / reddedilen / tümü filtreleri. |
| **Oyuncular** | Canlı skor tablosu (onaylı bingo zamanı → yüklenen bingo zamanı → onaylı görev sayısı). İsme tıklayınca oyuncunun kartı (görev adlarıyla). Gönderilmiş kutuya tıkla → incele / onayla / reddet. Gönderilmemiş **✋ görevli kontrolü** kutusuna tıkla → oyuncu “Yaptım” demese de **“Yerinde gördüm, onayla”** (SARI ise story'yi gördüm işareti şart; yönetici geri alabilir). Fotoğraf/video isteyen görevlerde oyuncunun yüklemesi beklenir. **CSV indir**. |
| **Kazananlar** | Projeksiyon için büyük liste, tam ekran düğmesi. Yalnızca hattı tamamen onaylı oyuncular. Altında **🎁 Ödül masası**: oyuncunun ekranındaki 4 haneli kodu yaz (ya da adını ara), **Ödülü ver** → kayıt düşülür, oyuncunun ekranında "Ödülünü aldın ✓" görünür; aynı kişiye ikinci kez verilemez, yanlışlıkla verilen geri alınır. Ödül sayısı sınırlıysa sıra dışı kalanlar işaretlenir. |
| **Görevler** | "Akdeniz GGJ kartını yükle" ile görseldeki 25 görev tek tıkla gelir. Görev ekle / düzenle / sil, SARI işareti, kanıt türü. |
| **Ayarlar & QR** | **Ödül sayısı** (0 = her bingo yapana; doluysa kalan ödül kulede ve oyuncu kartında görünür). **Ekip listesi** (her satıra bir ekip; girilirse oyuncu ekibini listeden seçer, ekip başına üst sınır varsayılan 5, dolu ekip seçilemez). **🧹 Etkinlik sonrası temizlik**: tüm fotoğraf ve videoları siler, görev durumları ve sonuçlar kalır. **Yönetim şifresini değiştir**. Masalara asılacak **giriş QR kodu** (yazdır / PNG indir). Oyun açık/kapalı, başlangıç-bitiş saati, etkinlik adı, story etiketi, sütunların da bingo sayılması (varsayılan **açık**: 12 hat; kapatılırsa yalnızca yatay ve çapraz). |

## Fotoğraf ve videolar nerede tutuluyor?

Firebase Storage yeni projelerde Blaze (kartlı) plan istediği için fotoğraflar **tarayıcıda küçültülüp
Firestore'a** yazılır; proje ücretsiz **Spark** planında çalışır.

- Tam boy: en uzun kenar 1080 px JPEG, < 400 KB → `users/{uid}/proofs/{görev}`
- Küçük resim: 240 px kare, < 35 KB → `users/{uid}/thumbs/{görev}` (kartta görünür)
- Görev kaydı (durum, zaman, not, video linki) → `users/{uid}/claims/{görev}`

Üçü tek bir toplu yazmada oluşur; kurallar fotoğrafsız görev kaydını reddeder.
Kaba hesap: 150 oyuncu × 25 görev × ~250 KB ≈ 0,9 GB (ücretsiz kota 1 GB). Daha kalabalık bir etkinlikte
`src/image.js` içindeki `FULL_MAX` / `FULL_BYTES` değerlerini düşürün.

**Videolar** Firestore'a sığmadığı için **Firebase Storage**'a yüklenir: `users/{uid}/videos/{görev}`
(en fazla 50 MB ve 30 sn, yalnızca video dosyası). Videodan bir kare kartta küçük resim olarak görünür.
Storage kuralları (`storage.rules.template`) oyuncunun yalnızca kendi klasörüne, görevi göndermeden önce
yüklemesine izin verir; gönderildikten sonra video değiştirilemez. Videoyu oyuncunun kendisi ve görevliler izleyebilir.

> **Storage için proje Blaze (kullandıkça öde) planında olmalı.** Google bunu yeni projelerde şart koşuyor; küçük
> bir etkinlik genelde ücretsiz kota içinde kalır ama kart tanımlamak gerekir. Blaze'e geçmek istemezseniz
> `.env` içinde `VITE_VIDEO_UPLOAD=false` yapın: video görevlerinde oyuncu bağlantı ekler ya da görevli yerinde kontrol eder.
> İlk `npm run deploy`'da Firebase, Storage kurallarının Firestore'u okuması için izin ister; onaylayın.

## Kurulum

Gereksinimler: Node.js 20.19+ (22 ile test edildi), bir Google hesabı. Emülatör testleri için Java (JDK 11+).

1. [Firebase konsolunda](https://console.firebase.google.com) proje oluşturun.
   - **Authentication → Sign-in method**: **Google** (oyuncu girişi) ve **Email/Password** (🔒 Yönetim girişi)
     sağlayıcılarını açın. **Anonymous kapalı kalsın** (kurallar zaten izin vermez).
   - **Authentication → Settings → Authorized domains**: sitenin yayınlanacağı alan adını ekleyin (ör. `gglabakdeniz.com`).
   - **Firestore Database → Create database** (production mode, konum örn. `eur3`).
   - Video yüklemesi için: projeyi **Blaze** planına alın ve **Storage → Get started** deyin.
   - **Proje ayarları → Web uygulaması ekle**, yapılandırma değerlerini kopyalayın.
2. Projeyi hazırlayın:
   ```bash
   npm install
   cp .env.example .env            # değerleri doldurun, VITE_ADMIN_USERNAME=gglabakdeniz
   cp .firebaserc.example .firebaserc   # proje kimliğini yazın
   ```
3. Canlıya alın (kuralları üretir, derler, Hosting + Firestore kurallarını yükler):
   ```bash
   npx firebase-tools login
   npm run deploy
   ```
4. **Yönetim hesabını açın** (deploy'dan hemen sonra, başkası bu adla hesap açmadan önce):
   Firebase konsolu → **Authentication → Users → Add user**
   - Email: `gglabakdeniz@panel.gglabakdeniz.com` (kullanıcı adınız + `@panel.gglabakdeniz.com`)
   - Password: ekibin kullanacağı şifre (en az 8 karakter önerilir; tahmin edilmesi zor olsun)
5. Siteyi açın, **🔒 Yönetim** → kullanıcı adı + şifre → **Görevler → Akdeniz GGJ kartını yükle**,
   **Ayarlar & QR**'dan QR'ı yazdırın.
6. Alan adı: Firebase Hosting → **Add custom domain** (örn. `bingo.gglabakdeniz.com`), ve
   Authentication → Settings → **Authorized domains** listesine ekleyin.
7. **Google girişi için önemli:** `.env` içindeki `VITE_FIREBASE_AUTH_DOMAIN`'i sitenin açıldığı alan adı yapın
   (örn. `bingo.gglabakdeniz.com` ya da `<proje>.web.app`), sonra `npm run deploy`. Varsayılan `<proje>.firebaseapp.com`
   farklı bir alan adı olduğu için Safari ve yeni Chrome sürümleri Google girişinin sonucunu silebilir; özellikle
   açılır pencere engellendiğinde kullanılan yönlendirmeli girişte "giriş yaptım ama hiçbir şey olmadı" görülür.
   Özel alan adı kullanıyorsanız Google Cloud Console → APIs & Services → Credentials → (Web client) →
   **Authorized redirect URIs**'a `https://bingo.gglabakdeniz.com/__/auth/handler` ekleyin.

Kullanıcı adını değiştirirseniz `.env` → `VITE_ADMIN_USERNAME`'i güncelleyin, konsolda yeni e-postayla hesap açın ve
`npm run deploy` çalıştırın (arayüz ve güvenlik kuralları aynı değerden üretilir). Şifreyi unutursanız konsolda
hesabı silip aynı e-postayla yeniden ekleyin.

### Etkinlikten önce kontrol listesi

- [ ] **Ücretsiz (Spark) planda kalınacaksa:** `.env` içinde `VITE_VIDEO_UPLOAD=false` (Storage için Blaze gerekir; video dosyası yüklenmez, oyuncu bağlantı ekler ya da görevli yerinde kontrol eder). Blaze'e geçilecekse **bütçe uyarısı** (Google Cloud → Billing → Budgets, örn. 5 $)
- [ ] `npm run test:unit` ve `npm run test:rules` geçiyor, `npm run deploy` hatasız
- [ ] Yönetim hesabı açıldı, şifre yalnızca ekipte; panelden girilebiliyor
- [ ] Görevler yüklendi; **Ayarlar**: etkinlik adı, başlangıç/bitiş saati, **ödül sayısı**, **ekip listesi**, ekip sınırı
- [ ] KVKK metni (`PrivacyText`) kurumun metniyle karşılaştırıldı
- [ ] QR yazdırıldı ve gerçek alan adını açıyor
- [ ] En az 3 gerçek telefonla deneme: iPhone Safari, Android Chrome, **Instagram içinden** açılan link
      (giriş, tanıtım, fotoğraf yükleme, 30 sn video (ya da bağlantı), onay, kulede kat çıkma, ödül kodu, duyuru pop-up'ı)
- [ ] Görevliler kuyruğu ve O / R / → kısayollarını biliyor; ödül masası kodla çalışıyor
- [ ] Sahnedeki ekran için Kule sekmesi → **Tam ekran**
- [ ] Etkinlikten sonra: CSV al, 60 gün içinde **🧹 temizlik** düğmesi

## Yerelde çalıştırma (emülatör)

**Tek tıkla (Windows):** proje klasöründeki **`BINGO-BASLAT.cmd`** dosyasına çift tıklayın (masaüstündeki "Akdeniz GGJ Bingo" kısayolu da bunu açar).
Veritabanı emülatörünü ve siteyi küçültülmüş iki pencerede başlatır, görevleri ve yönetim hesabını yükler, tarayıcıda
`http://localhost:5173` adresini açar. Zaten açıksa yalnızca tarayıcıyı açar. Kapatmak için **`BINGO-DURDUR.cmd`**.
Emülatör kapanınca deneme verileri silinir; her açılış temiz bir kartla başlar.


```bash
npm run emulators          # 1. terminal: Auth + Firestore + Storage emülatörü
npm run dev:emulator       # 2. terminal: yönetim hesabını ve 25 görevlik kartı hazırlar, http://localhost:5173
```
🔒 Yönetim → kullanıcı adı `gglabakdeniz`. Yerel şifre `.env.emulator.local` → `EMULATOR_PANEL_PASSWORD`
(git'e girmez; dosya yoksa `.env.emulator`'daki test şifresi kullanılır). `npm run dev:emulator` / `npm run seed:emulator`
emülatördeki hesabın şifresini bu değere eşitler. Emülatör modunda Auth
emülatörü Vite üzerinden aynı adresten sunulur; böylece Google girişi yayındaki gibi aynı alan adında çalışır.
Konsoldan: `__test.signIn("admin@example.com", "Admin")`, yönlendirmeli akışı denemek için `__test.forceRedirect(true)`.

## Testler

```bash
npm run test:unit    # oyun mantığı: hatlar, ret/onay, sıralama, CSV, kule, onay önceliği (22 test)
npm run test:rules   # Firestore + Storage kuralları, ayrı portlarda kendi emülatöründe (208 test)
```
`npm run test:rules` kendi emülatörünü ayrı portlarda açar (`firebase.test.json`: 8180 / 9299); geliştirme emülatörü
(`npm run emulators`) açıkken de çalışır ve onun verisine dokunmaz.

Kurallar şunları engeller: yönetim kullanıcı adı dışındaki şifreli hesapların ya da aynı e-postayla Google'dan gelenin paneli açması, fotoğraf isteyen görevin fotoğrafsız gönderilmesi, başkasının klasörüne video,
gönderilmiş videonun değiştirilmesi, oyuncunun kendini onaylaması, başkası adına yükleme,
fotoğrafı sonradan değiştirme, onaylanmış görevi geri alma, SARI görevde story onayı olmadan yükleme,
oyun kapalıyken / süre dolunca yükleme, oyuncunun başkalarının fotoğraflarını görmesi, ayarları/görevleri değiştirmesi,
oyuncunun kendine kat ya da ödül yazması, bingosu olmayana ödül verilmesi, sahte KVKK onay zamanı.

## Proje yapısı

```
src/
  App.jsx               giriş ekranı, HUD başlık, sekmeler
  components/Board.jsx  oyuncu kartı, durum paneli
  components/TaskModal.jsx  fotoğraf yükleme / görev detayı / geri alma
  components/Admin.jsx  inceleme, oyuncular, kazananlar, görevler, ayarlar
  components/ui.jsx     kesik köşeli buton, modal, fotoğraf yükleyiciler
  logic.js              saf oyun mantığı (Node'da test edilir)
  game.js               Firestore işlemleri
  image.js              tarayıcıda fotoğraf sıkıştırma
  tasks.js              Akdeniz GGJ kartının 25 görevi
firestore.rules.template  güvenlik kuralları (yönetici e-postaları yer tutucu)
public/img, public/fonts  GG Lab logosu, Game Jam logosu, site fontları
```
