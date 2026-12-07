// Política de conteúdo (CSP) com nonce: a cada acesso, um código aleatório novo. Só roda script que
// o próprio Next marcou com esse código (o Next lê o nonce do cabeçalho e marca os scripts sozinho).
// Um script injetado na página não tem o código e é bloqueado.
// Estilos continuam com 'unsafe-inline': gráficos e componentes usam style="" (risco baixo).
import { NextResponse, type NextRequest } from "next/server";

export function politicaDeConteudo(nonce: string, dev = false): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    // O service worker das notificações (/sw.js): com 'strict-dynamic', 'self' em script-src não vale para ele.
    "worker-src 'self'",
    "manifest-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = politicaDeConteudo(nonce, process.env.NODE_ENV === "development");
  const cabecalhos = new Headers(request.headers);
  cabecalhos.set("x-nonce", nonce);
  cabecalhos.set("Content-Security-Policy", csp);
  const resposta = NextResponse.next({ request: { headers: cabecalhos } });
  resposta.headers.set("Content-Security-Policy", csp);
  return resposta;
}

export const config = {
  matcher: [
    {
      // Fora: rotas de API (respondem JSON), arquivos estáticos e pré-carregamentos de link.
      source: "/((?!api|_next/static|_next/image|favicon.ico|sw.js).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
