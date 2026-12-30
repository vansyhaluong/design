import { registerHooks } from "node:module";

// Resolve the same aliases as Next when running .ts modules directly under Node.
export async function loadProjectModule(path) {
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (name.startsWith("@/lib/"))
        return next(new URL("../../src/" + name.slice(2) + ".ts", import.meta.url).href, context);
      return next(name, context);
    },
  });
  try {
    return await import(new URL("../../src/" + path, import.meta.url).href);
  } finally {
    hooks.deregister();
  }
}
