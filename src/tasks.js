// Akdeniz GGJ Bingo gorevleri (soldan saga / yukaridan asagi 5x5 kart).
// Dizilim: 12 hattin (5 satir, 5 sutun, 2 capraz) HER BIRINDE her turden en az bir gorev
// (none, gorsel = photo/shot, video) ve en az 2 SARI (story) gorev var. Birim testi bunu denetler;
// sira degisirse test/unit.mjs uyarir.
// story: SARI kutu -> Instagram'da etiketleyerek story paylasma sarti var.
// kind: gorevin istedigi kanit. Yukleme yalnizca gorev metni fotograf/video istiyorsa yapilir.
//   none  = kanit yok: oyuncu "Yaptim" der, gorevli yerinde kontrol edip onaylar
//   photo = fotograf, shot = ekran goruntusu (ikisi de resim yukler)
//   video = video yukler (Firebase Storage). Video yukleme kapaliysa baglanti ya da yerinde kontrol.
// icon: tahtada kucuk simge, title: dar ekranda gorunen kisa ad, text: tam gorev metni.
const T = (icon, title, text, story, kind) => ({ icon, title, text, story, kind });

export const DEFAULT_TASKS = [
  T("🪑", "Ekstrem oturuş", "Bilgisayar başında ekstrem bir oturuş pozisyonuna geçmiş birini bul ve fotoğrafla.", false, "photo"),
  T("🔊", "Saçma ses efekti", "Kendi sesinle kaydettiğin en saçma ses efektini oyuna ekle ve videosunu çek.", false, "video"),
  T("👣", "Adım sayar", "Adım sayarının 48 saat içinde 5.000 adımı geçtiğinin veya 500 adımın altında kaldığının ss'ini al.", true, "shot"),
  T("😴", "Uyuyan kulak", "Uyuyakalan bir ekip arkadaşına elinle kulak yaparak selfie çek.", false, "photo"),
  T("🐱", "Gizli kedi/ördek", "Oyununuza tema ile uzaktan yakından alakası olmayan gizli bir \"kedi\" veya \"ördek\" görseli/modeli sakla.", true, "none"),

  T("🛌", "Hayatı sorgulayan", "Yere veya masaya uzanıp tavana bakarak hayatı sorgulayan bir ekip arkadaşını fotoğrafla.", true, "photo"),
  T("💬", "Dramatik commit", "Kodda veya commit mesajında kendine veya ekibine yazdığın en dramatik/komik yorum satırını göster.", false, "none"),
  T("✊", "Taş-kağıt-makas", "Başka bir ekiple 5'te biten \"taş-kağıt-makas\" turnuvası yap ve kazan, videoya al.", false, "video"),
  T("🗣️", "Tek cümle puan", "Tanımadığın 3 farklı kişiden kendi oyun fikrinizi tek cümleyle puanlamasını iste (video).", false, "video"),
  T("👕", "En yaratıcı üst", "Etkinlikteki en yaratıcı veya en komik üstü giyen kişiyi bul ve kıyafetinin fotoğrafını çek.", true, "photo"),

  T("🟥", "Konsol sanatı", "Hata ayıklarken ekranda beliren kıpkırmızı konsol hatalarının (en az 10+ hata) SANATSAL bir fotoğrafını çek.", true, "photo"),
  T("🥤", "Bardak kulesi", "Masanızda boşalmış en az 10 bardak / şişeden oluşan \"kuleyi\" fotoğrafla.", true, "photo"),
  T("🤳", "Ekip selfiesi", "O anki çalışma ortamını ekibinle birlikte selfie çekerek Instagram'da story paylaş.", true, "photo"),
  T("🙆", "Senkron esneme", "Masadan kalkıp 15 saniye boyunca tüm ekiple senkronize şekilde esneme/ısınma hareketi yap.", false, "none"),
  T("💪", "Sağlıklı geliştirici", "Alandaki boş bir alanda 10 şınav veya 25 squat çekerek \"sağlıklı geliştirici\" olduğunu kanıtla (video).", false, "video"),

  T("🍾", "Bottle flip", "Bir su şişesini 3 kez art arda havaya atıp dik indirmeyi (bottle flip) başar (video).", false, "video"),
  T("🤖", "YZ eleştirisi", "Yapay zekaya oyununuzun fikrini sorup, eleştirmesini isteyip aldığın en komik cevabın ss'ini al.", true, "shot"),
  T("👀", "Bakışma yarışı", "Ekip arkadaşlarından biriyle 20 saniye boyunca göz kırpmadan bakışma yarışı yap.", false, "none"),
  T("🥚", "Easter egg", "Oyununuza hiçbir mantığı olmayan gizli bir \"Easter Egg\" ekle ve ekran görüntüsünü al.", true, "shot"),
  T("🕶️", "Hacker modu", "Güneş gözlüğü ve kapüşonla \"hacker\" moduna girmiş bir katılımcıyla selfie çek.", false, "photo"),

  T("🏀", "Çöp basketi", "Çöp kutusuna en az 2 metre uzaktan kağıt topu tek seferde basket at.", false, "none"),
  T("🧑‍🏫", "Mentor anı", "Alandaki bir mentoru masanıza çağırıp fikrinizi anlatırken (veya mentorun şaşkın bakışını) fotoğrafla.", false, "photo"),
  T("🎮", "Misafir testçi", "Hiç tanımadığın başka bir ekibin masasına gidip oyunlarını test et ve o anın fotoğrafını çek.", false, "photo"),
  T("📱", "Grup sohbeti", "Ekip WhatsApp/Discord grubunuzdaki komik mesajın ss'ini al.", true, "shot"),
  T("🎨", "1 dk Paint logo", "Oyununuzun logosunu veya kapak görselini Paint'te 1 dakikada çizerek ekran kaydı al.", true, "video"),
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
