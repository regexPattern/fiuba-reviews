const METODOS = new Set(["trace", "debug", "info", "warn", "error", "fatal"]);

const formatoDeLog = {
  meta: {
    type: "suggestion",
    messages: {
      formato: "El mensaje del log va en minúscula y sin puntuación final."
    }
  },
  create(context) {
    return {
      CallExpression(node) {
        const { callee } = node;
        if (
          callee.type !== "MemberExpression" ||
          callee.object.type !== "Identifier" ||
          !["log", "logger"].includes(callee.object.name) ||
          !METODOS.has(callee.property.name)
        ) {
          return;
        }

        /* pino acepta `log.info(msg)` y `log.info({ ...campos }, msg)`. */
        const mensaje = node.arguments.find(
          (arg) => arg.type === "Literal" && typeof arg.value === "string"
        );
        if (!mensaje) {
          return;
        }

        if (/^\p{Lu}/u.test(mensaje.value) || /[.!?]$/.test(mensaje.value)) {
          context.report({ node: mensaje, messageId: "formato" });
        }
      }
    };
  }
};

export default {
  meta: { name: "fiuba-reviews" },
  rules: { "formato-de-log": formatoDeLog }
};
