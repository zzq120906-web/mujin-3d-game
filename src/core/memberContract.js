const REQUIRED_FIELDS = ["id", "name", "role", "avatar", "color", "mount"];

export function defineMemberModule(definition) {
  if (!definition || typeof definition !== "object") {
    throw new TypeError("Member module definition must be an object.");
  }

  for (const field of REQUIRED_FIELDS) {
    if (definition[field] === undefined || definition[field] === null) {
      throw new Error("Member module is missing required field: " + field);
    }
  }

  if (!/^[a-z][a-z0-9-]*$/.test(definition.id)) {
    throw new Error("Member id must use lowercase letters, numbers or hyphens.");
  }

  if (typeof definition.mount !== "function") {
    throw new TypeError("Member mount must be a function.");
  }

  return Object.freeze({
    tagline: "",
    description: "",
    persona: "",
    mount: () => () => {},
    ...definition
  });
}
