import adrive from "../content/adrive.html?raw";
import inspireMono from "../content/inspire_mono.html?raw";
import reunimos from "../content/reunimos.html?raw";
import shoreIcon from "../content/shore_icon.html?raw";
import teambition from "../content/teambition.html?raw";
import wasmDesignUtils from "../content/wasm_design_utils.html?raw";

export const articleRoutes = {
  reunimos,
  inspire_mono: inspireMono,
  wasm_design_utils: wasmDesignUtils,
  adrive,
  shore_icon: shoreIcon,
  teambition,
} as const;

type ArticlePageProps = {
  route: keyof typeof articleRoutes;
  onNavigate?: (href: string) => void;
};

function localizeRecoveredHtml(html: string) {
  return html
    .replaceAll("https://mysite2026-blog-cyn6.vercel.app/blog/mono/", "/blog/mono/")
    .replaceAll("https://mysite2026-blog-cyn6.vercel.app/blog/adrive/", "/blog/adrive/")
    .replaceAll("https://mysite2026-blog-cyn6.vercel.app/blog/shore/", "/blog/shore/");
}

export function ArticlePage({ route, onNavigate }: ArticlePageProps) {
  const article = localizeRecoveredHtml(articleRoutes[route]);

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = (event.target as HTMLElement).closest("a");
    if (!target) return;
    const href = target.getAttribute("href");
    if (href && href.startsWith("/") && onNavigate) {
      event.preventDefault();
      onNavigate(href);
    }
  };

  return (
    <div className="page-scroller article-scroller" data-page={route} onClick={handleClick}>
      <div dangerouslySetInnerHTML={{ __html: article }} />
    </div>
  );
}
