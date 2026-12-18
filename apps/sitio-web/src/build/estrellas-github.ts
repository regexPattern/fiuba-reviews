export async function obtenerEstrellasGithub(repo: string): Promise<number | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: {
        Accept: "application/vnd.github+json",
        ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` })
      },
      signal: AbortSignal.timeout(10_000)
    });
    if (!res.ok) {throw new Error(`HTTP ${res.status}`);}

    const { stargazers_count: estrellas } = (await res.json()) as { stargazers_count: unknown };
    if (typeof estrellas !== "number") {throw new Error("Respuesta sin `stargazers_count`.");}

    return estrellas;
  } catch (error) {
    console.warn("No se pudieron obtener las estrellas del repo.", error);
    return null;
  }
}
