// Akdeniz GGJ Bingo gorevleri ("ggj 27 bingo.docx" ile ayni 5 kategori x 5 gorev, soldan saga / yukaridan asagi 5x5 kart).
// Kategoriler: KODSAL, EKİPSEL, ICEBREAKER, VIDEO CHALLENGE, SOSYAL MEDYA.
// Dizilim kurali: 12 hattin (5 satir, 5 sutun, 2 capraz) HER BIRINDE her kategoriden TAM bir gorev ve en az 2 SARI (story)
// gorev vardir. Sira degisirse ya da gorev eklenirse test/unit.mjs uyarir; yeniden dizmek icin scripts/arrange-card.mjs.
// story: SARI kutu -> Instagram'da etiketleyerek story paylasma sarti var.
// kind: gorevin istedigi kanit. Yukleme yalnizca gorev metni fotograf/video istiyorsa yapilir.
//   none  = kanit yok: oyuncu "Yaptim" der, gorevli yerinde kontrol edip onaylar
//   photo = fotograf, shot = ekran goruntusu (ikisi de resim yukler)
//   video = video (dosya yuklenir ya da baglanti verilir; yukleme kapaliysa baglanti ya da yerinde kontrol)
// icon: tahtada kucuk simge, title: dar ekranda gorunen kisa ad, text: tam gorev metni, cat: kategori.
const T = (icon, title, text, story, kind, cat) => ({ icon, title, text, story, kind, cat });

export const CATEGORIES = ["KODSAL", "EKİPSEL", "ICEBREAKER", "VIDEO CHALLENGE", "SOSYAL MEDYA"];

export const DEFAULT_TASKS = [
  T("🤖", "YZ eleştirisi", "Yapay zekaya oyununuzun fikrini sorup, ağır bir şekilde eleştirmesini isteyip aldığın en absürt, komik veya hüsrana uğratıcı cevabın ekran görüntüsünü Instagram'da story paylaş. (@akdenizgamejam etiketleyerek)", true, "shot", "SOSYAL MEDYA"),
  T("👕", "En yaratıcı üst", "Etkinlikteki en yaratıcı veya en komik tişörtü/sweatshirt'ü giyen kişiyi bul ve kıyafetinin fotoğrafını çek.", true, "photo", "ICEBREAKER"),
  T("💪", "Sağlıklı geliştirici", "Alandaki boş bir alanda veya koridorda 10 şınav veya 25 squat çekerek \"sağlıklı geliştirici\" olduğunu kanıtla (video).", false, "video", "VIDEO CHALLENGE"),
  T("🥚", "Easter egg", "Oyununuza hiçbir mantığı olmayan gizli bir \"Easter Egg\" (örneğin alakasız bir köşede duran karpuz veya meme görseli) ekle ve ekran görüntüsünü al.", true, "shot", "KODSAL"),
  T("🪑", "Ekstrem oturuş", "Bilgisayar başında ekstrem bir oturuş pozisyonuna (sandalyeye ters oturma, bağdaş kurma vb.) geçmiş birini bul ve fotoğrafla.", false, "photo", "EKİPSEL"),

  T("🏀", "Çöp basketi", "Çöp kutusuna en az 2 metre uzaktan kağıt topu tek seferde basket at (video).", false, "video", "VIDEO CHALLENGE"),
  T("💬", "Dramatik commit", "Kodda veya commit mesajında kendine veya ekibine yazdığın en dramatik/komik yorum satırını göster.", false, "none", "KODSAL"),
  T("🥤", "Bardak kulesi", "Masanızda boşalmış en az 8 kahve/enerji içeceği/su şişesinden oluşan \"kuleyi\" fotoğrafla.", true, "photo", "EKİPSEL"),
  T("🤳", "Ekip selfiesi", "O anki çalışma ortamını ekibinle birlikte selfie çekerek Instagram'da story paylaş. (@akdenizgamejam etiketleyerek)", true, "photo", "SOSYAL MEDYA"),
  T("🧑‍🏫", "Mentor anı", "Alandaki bir mentoru masanıza çağırıp fikrinizi anlatırken (veya mentorun şaşkın bakışını) fotoğrafla.", false, "photo", "ICEBREAKER"),

  T("😴", "Uyuyan kulak", "Uyuyakalan bir ekip arkadaşına elinle kulak yaparak selfie çek.", false, "photo", "EKİPSEL"),
  T("📱", "Grup sohbeti", "Ekip WhatsApp/Discord grubunuzdaki en bağlamından kopuk, komik mesajın ekran görüntüsünü Instagram'da story paylaş. (@akdenizgamejam etiketleyerek)", true, "shot", "SOSYAL MEDYA"),
  T("✊", "Taş-kağıt-makas", "Başka bir ekiple 5'te biten \"taş-kağıt-makas\" turnuvası yap ve \"kazan\"dığın anı videoya al.", false, "video", "ICEBREAKER"),
  T("🙆", "Senkron esneme", "Masadan kalkıp 15 saniye boyunca tüm ekiple senkronize şekilde esneme/ısınma hareketi yap (video).", false, "video", "VIDEO CHALLENGE"),
  T("🐱", "Gizli kedi/ördek", "Oyununuza tema ile uzaktan yakından alakası olmayan gizli bir \"kedi\" veya \"ördek\" görseli/modeli sakla.", true, "none", "KODSAL"),

  T("🗣️", "Tek cümle puan", "Tanımadığın 3 farklı kişiden kendi oyun fikrinizi tek cümleyle puanlamasını iste (video).", false, "video", "ICEBREAKER"),
  T("👀", "Bakışma yarışı", "Ekip arkadaşlarından biriyle 20 saniye boyunca göz kırpmadan bakışma yarışı yap (video).", false, "video", "VIDEO CHALLENGE"),
  T("🔊", "Saçma ses efekti", "Kendi sesinle kaydettiğin en saçma ses efektini (patlama, zıplama veya hasar alma sesi) oyuna ekle ve videosunu çek.", false, "video", "KODSAL"),
  T("🛌", "Hayatı sorgulayan", "Yere veya masaya uzanıp tavana bakarak hayatı sorgulayan bir ekip arkadaşını fotoğrafla.", true, "photo", "EKİPSEL"),
  T("👣", "Adım sayar", "Telefonundaki adım sayarın 48 saat içinde 5.000 adımı geçtiğini veya 500 adımın altında kaldığını gösteren ekran görüntüsünü Instagram'da story paylaş. (@akdenizgamejam etiketleyerek)", true, "shot", "SOSYAL MEDYA"),

  T("🟥", "Konsol sanatı", "Hata ayıklarken (debug) ekranda beliren kıpkırmızı konsol hatalarının (en az 10+ hata) SANATSAL bir fotoğrafını çek.", true, "photo", "KODSAL"),
  T("🕶️", "Hacker modu", "Gecenin ilerleyen saatlerinde güneş gözlüğü ve kapüşonla \"hacker\" moduna girmiş bir katılımcıyla selfie çek.", false, "photo", "EKİPSEL"),
  T("🎨", "1 dk Paint logo", "Kendi oyununuzun logosunu veya kapak görselini Paint'te 1 dakikada baştan çizip ekran kaydı alarak hızlandırılmış bir video olarak Instagram'da story paylaş. (@akdenizgamejam etiketleyerek)", true, "video", "SOSYAL MEDYA"),
  T("🎮", "Misafir testçi", "Hiç tanımadığın başka bir ekibin masasına gidip oyunlarını test et ve o anın fotoğrafını çek.", false, "photo", "ICEBREAKER"),
  T("🍾", "Bottle flip", "Bir su şişesini 3 kez art arda havaya atıp dik indirmeyi (bottle flip) başar (video).", false, "video", "VIDEO CHALLENGE"),
].map((t, i) => ({ ...t, id: `g${String(i + 1).padStart(2, "0")}`, order: i }));

export const KIND_LABEL = {
  none: "Görevli kontrolü",
  photo: "Fotoğraf",
  shot: "Ekran görüntüsü",
  video: "Video",
};

// Gorev hangi kaniti istiyor? (turu belirtilmemis eski kayitlar fotograf sayilir)
export const kindOf = (sq) => (["none", "photo", "shot", "video"].includes(sq?.kind) ? sq.kind : "photo");
export const needsImage = (sq) => ["photo", "shot"].includes(kindOf(sq));
