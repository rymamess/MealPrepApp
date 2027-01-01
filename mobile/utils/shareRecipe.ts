// Partage d'un fichier HTML depuis la version web : menu de partage du système quand le
// navigateur accepte les fichiers, sinon téléchargement.
export async function shareHtmlFile(html: string, fileName: string, title: string): Promise<void> {
  const file = new File([html], fileName, { type: 'text/html' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (err) {
      // Menu fermé par l'utilisateur : rien à faire. Autre échec : on télécharge.
      if (err instanceof Error && err.name === 'AbortError') return;
    }
  }

  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
