/**
 * 撮影場所や日時が入りうるメタデータの目印。
 * 圧縮して入れる形式もあるので、中身ではなく、入れ物の名前（チャンク名など）を探す。
 */
const MARKERS = [
  // Exif: JPEG・HEIC、PNG、WebP、ImageMagick が PNG に入れる形
  "Exif\0\0",
  "eXIf",
  "EXIF",
  "Raw profile type",
  // XMP: JPEG、PNG、WebP、どの形式でも本文の先頭に入る名前空間
  "http://ns.adobe.com/xap/",
  "XML:com.adobe.xmp",
  "XMP ",
  "adobe:ns:meta/",
];

/**
 * 画像に、位置情報が入りうるメタデータがあるか。
 * 形式ごとに読み解かず、目印のバイト列を探すだけにする。画素の中に偶然現れても、
 * 描き直しが 1 回増えるだけで困らない。
 */
export async function hasPhotoMetadata(file: Blob): Promise<boolean> {
  // latin1 は 1 バイトを 1 文字にするので、そのまま文字列として探せる
  const text = new TextDecoder("latin1").decode(await file.arrayBuffer());
  return MARKERS.some((marker) => text.includes(marker));
}
