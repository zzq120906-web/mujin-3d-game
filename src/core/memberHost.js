export class MemberHost {
  constructor(room, options = {}) {
    this.room = room;
    this.onError = options.onError ?? ((error) => console.error("[member-host]", error));
    this.activeCleanup = null;
    this.activeMemberId = null;
  }

  mount(member, container) {
    this.unmount();

    if (!member || !container) return;

    try {
      const cleanup = member.mount({
        container,
        room: this.room,
        member
      });

      this.activeCleanup = typeof cleanup === "function" ? cleanup : null;
      this.activeMemberId = member.id;
      this.room.emit("member:mounted", { memberId: member.id });
    } catch (error) {
      this.onError(error, member);
      container.textContent = member.name + " 的模块加载失败，请检查该成员文件。";
    }
  }

  unmount() {
    if (this.activeCleanup) {
      try {
        this.activeCleanup();
      } catch (error) {
        this.onError(error, { id: this.activeMemberId });
      }
    }

    this.activeCleanup = null;
    this.activeMemberId = null;
  }

  dispose() {
    this.unmount();
  }
}
