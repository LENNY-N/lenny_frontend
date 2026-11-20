export function fileInfo(file) {
  const mb = file.size / 1048576;
  return {
    name: file.name,
    meta: `${mb < 0.1 ? "<0.1" : mb.toFixed(1)} MB • Just uploaded`,
    url: URL.createObjectURL(file),
  };
}
