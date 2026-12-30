function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

export function mountMemberPanel({ container, member, extensionTitle, extensionDescription }) {
  container.innerHTML =
    '<section class="member-module member-module-' + escapeHtml(member.id) + '">' +
      '<div class="module-profile-head">' +
        '<div class="module-avatar avatar-' + escapeHtml(member.color) + '">' + escapeHtml(member.avatar) + '</div>' +
        '<div class="module-profile-copy">' +
          '<span class="eyebrow">INDEPENDENT MEMBER MODULE</span>' +
          '<h2>' + escapeHtml(member.name) + '</h2>' +
          '<p>' + escapeHtml(member.role) + '</p>' +
        '</div>' +
      '</div>' +
      '<p class="module-tagline">' + escapeHtml(member.tagline) + '</p>' +
      '<p class="module-description">' + escapeHtml(member.description) + '</p>' +
      '<div class="module-divider"></div>' +
      '<div class="module-extension">' +
        '<div class="module-extension-top">' +
          '<span class="extension-mark">＋</span>' +
          '<span class="eyebrow">PERSONAL EXTENSION SLOT</span>' +
        '</div>' +
        '<h3>' + escapeHtml(extensionTitle) + '</h3>' +
        '<p>' + escapeHtml(extensionDescription) + '</p>' +
      '</div>' +
      '<details class="persona-details">' +
        '<summary>查看本模块角色设定</summary>' +
        '<p>' + escapeHtml(member.persona) + '</p>' +
      '</details>' +
    '</section>';

  return () => {
    container.replaceChildren();
  };
}
