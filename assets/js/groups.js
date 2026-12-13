// Một mẫu nail có thể thuộc nhiều nhóm: groups = ["ombre", "dinh-da"].
// "group" là nhóm chính (nhóm đầu tiên); mẫu cũ chỉ có "group".
// Để riêng một file: trình duyệt còn giữ bản cũ của data.js thì trang khách vẫn chạy.
export const groupsOf = (it) => (it.groups?.length ? it.groups : [it.group]);
export const inGroup = (it, id) => groupsOf(it).includes(id);
