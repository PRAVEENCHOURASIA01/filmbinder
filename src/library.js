const key = "film-library-v1";
export function parse(raw) {
  const { items, lists } = JSON.parse(raw);
  const valid = (id) => /^(tv|movie)-[1-9]\d{0,8}$/.test(id);
  if (
    !items ||
    Array.isArray(items) ||
    typeof items !== "object" ||
    !Array.isArray(lists)
  )
    throw Error();
  for (const [id, x] of Object.entries(items)) {
    if (
      !valid(id) ||
      id !== x.id ||
      typeof x.title !== "string" ||
      typeof (x.review ?? "") !== "string" ||
      x.review?.length > 500 ||
      typeof (x.poster ?? "") !== "string" ||
      !["string", "number"].includes(typeof (x.year ?? "")) ||
      !Array.isArray(x.genres) ||
      ![-1, 0, 1, undefined].includes(x.vote)
    )
      throw Error();
  }
  for (const l of lists)
    if (
      typeof l.name !== "string" ||
      !l.name.trim() ||
      l.name.length > 60 ||
      !/^[a-f0-9-]{36}$/.test(l.id) ||
      !Array.isArray(l.ids) ||
      !l.ids.every((x) => typeof x === "string" && valid(x) && items[x])
    )
      throw Error();
  return { items, lists };
}
export function load() {
  return parse(localStorage.getItem(key) || '{"items":{},"lists":[]}');
}
export function persist(data) {
  localStorage.setItem(key, JSON.stringify(data));
}
