import { abrirWhatsApp } from "./whatsapp";
import {
  Leaf,
  ShieldCheck,
  TreePine,
  Droplets,
  Ruler,
  CheckCircle2,
  Phone,
  Mail,
  MapPin,
  Menu,
  X,
  ChevronRight,
  Lock,
  Fence,
  Hammer,
  Sprout,
  Sparkles,
  Star,
} from "lucide-react";
import { useState, useEffect, lazy, Suspense } from "react";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
const AdminDashboard = lazy(() => import("./components/AdminDashboard"));
const AdminLoginModal = lazy(() => import("./components/AdminLoginModal"));
import { Toaster, toast } from "react-hot-toast";
import { FOOTER_GROUPS, HEADER_LINKS } from "./pages/nav";
import LATEST_POSTS from "virtual:blog-latest";
import gallerySnapshot from "./pages/gallerySnapshot.json";

const pageHref = (slug: string) => (slug ? `${import.meta.env.BASE_URL}${slug}/` : import.meta.env.BASE_URL);
const DECK_IMAGE = `${import.meta.env.BASE_URL}deck-tratado.jpg`;

// Foto da galeria "Nossas Madeiras" (Nº 4): funcionária medindo o topo do poste.
const MEDINDO_FOTO = "https://ycnxgshttjdlsyabhcks.supabase.co/storage/v1/object/public/images/gallery/1782394252700-a4xrqn.webp";

type HomeProduct = {
  slug: string;
  name: string;
  size: string;
  desc: string;
  photoIndex: number;
  photoUrl?: string;
  photoAlt?: string;
};

const HOME_PRODUCTS: HomeProduct[] = [
  { slug: "produtos/mourao-de-eucalipto-tratado", name: "Mourão de eucalipto tratado", size: "2,20m · 4 a 14 cm", desc: "A linha da cerca rural, do refugo ao super grosso, além de lasca.", photoIndex: 15 },
  { slug: "produtos/esticador-de-eucalipto-tratado", name: "Esticador de eucalipto tratado", size: "2,50m · 10 a 32 cm", desc: "Para cantos, porteiras e pontos de tensão do arame.", photoIndex: 16 },
  { slug: "produtos/palanque-de-eucalipto-tratado", name: "Palanque de eucalipto tratado", size: "3,20m a 7m · 10 a 32 cm", desc: "Pergolados, currais, mangueiras, porteiras e construção civil.", photoIndex: 6 },
  { slug: "produtos/poste-de-eucalipto-tratado", name: "Pilares de eucalipto tratado", size: "8m a 12m · 10 a 32 cm", desc: "Força e versatilidade na construção civil: coberturas e estruturas de grande carga.", photoIndex: 2 },
  { slug: "produtos/vara-de-eucalipto-tratado", name: "Vara de eucalipto tratado", size: "2,50m a 8m · 4 a 12 cm", desc: "Pergolados, cercas leves, paisagismo e cultivo.", photoIndex: 4 },
  { slug: "produtos/madeira-serrada-de-eucalipto", name: "Madeira serrada de eucalipto", size: "Caibro, viga, prancha e ripa", desc: "Decks de eucalipto, pinus e ipê tratado de alta qualidade, além de madeiras serradas como tábuas, esteiras de bambu e vigotas tratadas.", photoIndex: 3, photoUrl: DECK_IMAGE, photoAlt: "Deck de madeira tratada com guarda-corpo em área rural" },
];

// Amostra exibida enquanto as escolhas do painel ainda estão carregando.
const FEATURED_GALLERY = [20, 1, 7].map(index => gallerySnapshot.rows[index]);

const getSupabase = async () => (await import("./supabase")).supabase;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface SupabaseErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
  }
}

export function handleSupabaseError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: SupabaseErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: undefined,
      email: undefined,
    },
    operationType,
    path
  }
  console.error('Supabase Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface GalleryItem {
  id: string;
  url: string;
  category: string;
  order: number;
  createdAt: Date;
  pages?: string[]; // páginas do site onde a foto aparece (ver src/pages/galleryPages.ts)
  alt?: string | null; // descrição da foto
}

export interface SiteImages {
  hero: string;
  about: string;
  sust1: string;
  medicao: string;
  promotion?: {
    id?: string;
    url: string;
    active: boolean;
    link?: string;
  };
  _allSiteContent?: {
    id: string;
    url: string;
    type: string;
    createdAt: Date;
    active?: boolean;
  }[];
  gallery: {
    rural: GalleryItem[];
    civil: GalleryItem[];
    paisagismo: GalleryItem[];
    ideias: GalleryItem[];
  };
}

const HERO_IMAGE = `${import.meta.env.BASE_URL}hero-autoclave.jpg`;
const HERO_IMAGE_480 = `${import.meta.env.BASE_URL}hero-autoclave-480.jpg`;
const HERO_IMAGE_800 = `${import.meta.env.BASE_URL}hero-autoclave-800.jpg`;
const CITRIODORA_IMAGE = `${import.meta.env.BASE_URL}citriodora-optimized.webp`;
const CITRIODORA_IMAGE_480 = `${import.meta.env.BASE_URL}citriodora-480.webp`;

const initialImages: SiteImages = {
  hero: HERO_IMAGE,
  about: CITRIODORA_IMAGE,
  sust1: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?q=80&w=1964&auto=format&fit=crop",
  medicao: "https://images.unsplash.com/photo-1503387762-592dee58c160?q=80&w=2070&auto=format&fit=crop",
  gallery: {
    rural: [],
    civil: [],
    paisagismo: [],
    ideias: []
  }
};

const unsplashVariant = (source: string, width: number): string | null => {
  try {
    const url = new URL(source);
    if (url.hostname !== "images.unsplash.com") return null;
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", "60");
    url.searchParams.set("auto", "format");
    url.searchParams.set("fit", "crop");
    return url.toString();
  } catch {
    return null;
  }
};

// Keep the CMS photo while serving a correctly encoded, lightweight copy.
const optimizedStoredImage = (source: string) => {
  if (source.includes("/site/1782393303287-7hfx4.webp")) return CITRIODORA_IMAGE;
  if (source.includes("photo-1542273917363-3b1817f69a2d")) return HERO_IMAGE;
  return source;
};

const responsiveImage = (source: string, widths: number[]) => {
  const displaySource = optimizedStoredImage(source);
  if (displaySource === CITRIODORA_IMAGE) {
    return {
      src: CITRIODORA_IMAGE,
      srcSet: `${CITRIODORA_IMAGE_480} 480w, ${CITRIODORA_IMAGE} 640w`,
    };
  }
  if (displaySource === HERO_IMAGE) {
    return {
      src: HERO_IMAGE,
      srcSet: `${HERO_IMAGE_480} 480w, ${HERO_IMAGE_800} 800w, ${HERO_IMAGE} 1491w`,
    };
  }
  return {
    src: unsplashVariant(displaySource, widths[Math.min(1, widths.length - 1)]) ?? displaySource,
    srcSet: unsplashVariant(displaySource, widths[0])
      ? widths.map(width => `${unsplashVariant(displaySource, width)} ${width}w`).join(", ")
      : undefined,
  };
};

const Logo = ({ className = "" }: { className?: string }) => (
  <div className={`flex items-center gap-3 ${className}`}>
    <div className="flex flex-col justify-between h-[28px] w-[32px]">
      <div className="h-[6px] w-full bg-[#A1C913]"></div>
      <div className="h-[6px] w-full bg-[#A1C913]"></div>
      <div className="h-[6px] w-full bg-[#A1C913]"></div>
    </div>
    <div className="flex flex-col justify-center">
      <span className="text-[#FDF8E7] font-black text-[22px] leading-[0.85] tracking-wide" style={{ fontFamily: 'Arial, sans-serif' }}>EUCALYPTUS</span>{" "}
      <span className="text-[#D8B990] text-[10px] font-normal tracking-[0.45em] leading-none ml-[2px] mt-[3px]" style={{ fontFamily: 'Arial, sans-serif' }}>TRATADOS</span>
    </div>
  </div>
);

const PromotionModal = ({ promo, onClose }: { promo: NonNullable<SiteImages['promotion']>, onClose: () => void }) => {
  if (!promo.active || !promo.url) return null;

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="relative max-w-lg w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        initial={{ scale: 0.9, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 bg-black/20 hover:bg-black/40 text-white rounded-full transition-colors backdrop-blur-md"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="relative aspect-[4/5] w-full">
          <img
            src={promo.url}
            alt="Promoção"
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2 py-0.5 bg-[#e9c46a] text-[#183e26] text-[10px] font-bold uppercase rounded">Destaque</span>
            </div>
            <h3 className="text-xl font-bold text-white mb-4">Confira nossa oferta especial!</h3>
            <div className="flex gap-3">
              <a
                href="https://wa.me/5518996354444"
                onClick={() => { if (typeof window !== "undefined" && (window as any).dataLayer) (window as any).dataLayer.push({ event: "whatsapp_click", source: "promotion" }); }}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 bg-[#A1C913] hover:bg-[#8eb111] text-[#183e26] py-3 rounded-xl font-bold text-center transition-all transform hover:scale-[1.02] active:scale-[0.98]"
              >
                Aproveitar Agora
              </a>
              <button
                onClick={onClose}
                className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl font-medium transition-colors backdrop-blur-md"
              >
                Depois
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default function App() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  // O cadeado das páginas estáticas leva para a home com #acesso-restrito: abre o login.
  useEffect(() => {
    if (window.location.hash === "#acesso-restrito") {
      setIsLoginModalOpen(true);
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | undefined>(undefined);
  const [siteImages, setSiteImages] = useState<SiteImages>(initialImages);
  const [activeGalleryTab, setActiveGalleryTab] = useState<"destaques" | "rural" | "civil" | "paisagismo" | "ideias">("destaques");
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isDataLoaded, setIsDataLoaded] = useState({ site: false, gallery: false });

  // Visit tracking is intentionally delayed so it never competes with the hero.
  useEffect(() => {
    const trackVisit = async () => {
      // Only track once per session to avoid noise
      const hasVisited = sessionStorage.getItem('site_visited');
      if (hasVisited) return;

      try {
        let regionData = { region: 'Desconhecido', city: 'Desconhecido', country: 'Desconhecido' };
        try {
          // Using a free geolocation API with a timeout
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout

          const response = await fetch('https://ipapi.co/json/', { signal: controller.signal });
          clearTimeout(timeoutId);

          if (response.ok) {
            const data = await response.json();
            regionData = {
              region: data.region || 'Desconhecido',
              city: data.city || 'Desconhecido',
              country: data.country_name || 'Desconhecido'
            };
          }
        } catch (e) {
          console.warn('Could not fetch geolocation or timeout reached', e);
        }

        const supabase = await getSupabase();
        if (supabase) {
          await supabase.from('visits').insert([{
            user_agent: navigator.userAgent,
            ...regionData
          }]);
        }
        sessionStorage.setItem('site_visited', 'true');
      } catch (error) {
        console.error('Error tracking visit:', error);
      }
    };

    const timer = window.setTimeout(() => {
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(() => void trackVisit(), { timeout: 4000 });
      } else {
        void trackVisit();
      }
    }, 5000);

    return () => window.clearTimeout(timer);
  }, []);

  // Authentication is only needed for the restricted area, so initialize it
  // after the public hero has painted.
  useEffect(() => {
    let subscription: { unsubscribe: () => void } | undefined;
    let cancelled = false;

    const initializeAuth = async () => {
      const supabase = await getSupabase();
      if (!supabase || cancelled) {
        setIsAuthReady(true);
        return;
      }

      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        const user = session?.user;
        if (user && user.email !== 'fazendajt@gmail.com') {
          void supabase.auth.signOut();
          setIsAdminLoggedIn(false);
          setUserEmail(undefined);
          toast.error("Acesso negado. Apenas o administrador autorizado pode acessar esta área.", {
            id: "auth-denied"
          });
        } else {
          setIsAdminLoggedIn(!!user);
          setUserEmail(user?.email);
        }
        setIsAuthReady(true);
      });
      subscription = data.subscription;
    };

    const timer = window.setTimeout(() => void initializeAuth(), 2500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      subscription?.unsubscribe();
    };
  }, []);

  const fetchSiteContent = async () => {
    try {
      console.log("Fetching site content from Supabase...");
      const supabase = await getSupabase();
      let docs: any[] = [];

      if (supabase) {
        const { data, error } = await supabase
          .from('site_content')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;
        docs = data.map(d => ({
          ...d,
          createdAt: new Date(d.created_at)
        }));
      } else {
        console.warn("Supabase client not initialized, cannot fetch site content.");
        setIsDataLoaded(prev => ({ ...prev, site: true }));
        return;
      }

      let latestImages: Partial<SiteImages> = {};
      const foundTypes = new Set();
      const foundActive = new Set();

      const allContent = docs.map((data: any) => {
        const type = data.type as keyof SiteImages;
        const item = {
          ...data,
          active: data.active || false
        };

        if (type === 'promotion') {
          if (data.active) {
            latestImages.promotion = {
              id: data.id,
              url: data.url,
              active: true,
              link: data.link
            };
          }
        } else if (type) {
          if (data.active) {
            if (!latestImages[type] || !foundActive.has(type)) {
              (latestImages as any)[type] = data.url;
              foundActive.add(type);
            }
          } else if (!foundActive.has(type) && !foundTypes.has(type)) {
            (latestImages as any)[type] = data.url;
            foundTypes.add(type);
          }
        }
        return item;
      });

      setSiteImages(prev => ({
        ...prev,
        ...latestImages,
        _allSiteContent: allContent
      }));
      setIsDataLoaded(prev => ({ ...prev, site: true }));
    } catch (error: any) {
      console.error("Error loading site content from Supabase:", error);
      setIsDataLoaded(prev => ({ ...prev, site: true }));
    }
  };

  const fetchGallery = async () => {
    try {
      console.log("Fetching gallery from Supabase...");
      const supabase = await getSupabase();
      let allItems: GalleryItem[] = [];

      if (supabase) {
        const { data, error } = await supabase
          .from('gallery')
          .select('*');

        if (error) throw error;
        allItems = data.map(d => ({
          ...d,
          createdAt: new Date(d.created_at),
          order: d.order ?? 999999
        }));
      } else {
        console.warn("Supabase client not initialized, cannot fetch gallery.");
        setIsDataLoaded(prev => ({ ...prev, gallery: true }));
        return;
      }

      const newGallery = {
        rural: [] as GalleryItem[],
        civil: [] as GalleryItem[],
        paisagismo: [] as GalleryItem[],
        ideias: [] as GalleryItem[],
      };

      allItems.sort((a: any, b: any) => {
        if (a.order !== b.order) return a.order - b.order;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });

      allItems.forEach(item => {
        if (item.category in newGallery) {
          (newGallery as any)[item.category].push(item);
        }
      });

      setSiteImages(prev => ({
        ...prev,
        gallery: newGallery
      }));
      setIsDataLoaded(prev => ({ ...prev, gallery: true }));
    } catch (error: any) {
      console.error("Error loading gallery:", error);
      if (error?.message?.includes("Quota exceeded")) {
        toast.error("Limite de visualizações da galeria atingido por hoje.", {
          duration: 10000,
          id: "quota-error-gallery"
        });
      }
      setIsDataLoaded(prev => ({ ...prev, gallery: true }));
    }
  };

  useEffect(() => {
    const contentTimer = window.setTimeout(() => void fetchSiteContent(), 600);
    const galleryTimer = window.setTimeout(() => {
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(() => void fetchGallery(), { timeout: 4000 });
      } else {
        void fetchGallery();
      }
    }, 2200);

    return () => {
      window.clearTimeout(contentTimer);
      window.clearTimeout(galleryTimer);
    };
  }, []);

  const [isPromoOpen, setIsPromoOpen] = useState(false);

  useEffect(() => {
    if (isDataLoaded.site && siteImages.promotion?.active) {
      const hasSeenPromo = sessionStorage.getItem('promo_seen');
      if (!hasSeenPromo) {
        const timer = setTimeout(() => {
          setIsPromoOpen(true);
        }, 1500);
        return () => clearTimeout(timer);
      }
    }
  }, [isDataLoaded.site, siteImages.promotion]);

  const handleClosePromo = () => {
    setIsPromoOpen(false);
    sessionStorage.setItem('promo_seen', 'true');
  };

  const handleLogout = async () => {
    try {
      const supabase = await getSupabase();
      if (supabase) {
        await supabase.auth.signOut();
      }
      setIsAdminLoggedIn(false);
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  if (isAdminLoggedIn && isAuthReady) {
    return (
      <>
        <Toaster position="top-right" />
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Abrindo painel...</div>}>
          <AdminDashboard
            onLogout={handleLogout}
            siteImages={siteImages}
            setSiteImages={setSiteImages}
            refreshSiteContent={fetchSiteContent}
            refreshGallery={fetchGallery}
            userEmail={userEmail}
          />
        </Suspense>
      </>
    );
  }

  const fadeIn = {
    initial: { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true },
    transition: { duration: 0.32, ease: "easeOut" },
  };

  const galleryItems = activeGalleryTab === "destaques"
    ? isDataLoaded.gallery
      ? (Object.values(siteImages.gallery).flat() as GalleryItem[]).filter(item => item.pages?.includes("destaques"))
      : FEATURED_GALLERY
    : siteImages.gallery[activeGalleryTab];

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen font-sans text-stone-800">

      <AnimatePresence>
        {isPromoOpen && siteImages.promotion && (
          <PromotionModal promo={siteImages.promotion} onClose={handleClosePromo} />
        )}
      </AnimatePresence>


      <Toaster position="top-right" />
      {/* Navigation */}
      <nav className="fixed w-full z-50 bg-[#183e26]/95 backdrop-blur-md border-b border-[#183e26]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-20 items-center">
            <a href={import.meta.env.BASE_URL} aria-label="Eucalyptus Tratados, página inicial" className="flex-shrink-0 flex items-center">
              <Logo />
            </a>

            <div className="hidden lg:flex space-x-3.5 xl:space-x-8 ml-4 items-center">
              {HEADER_LINKS.map((link) => (
                <a
                  key={link.slug}
                  href={pageHref(link.slug)}
                  className="text-stone-200 hover:text-white font-medium transition-colors"
                >
                  {link.name}
                </a>
              ))}
              <a
                href="#contato"
                className="bg-[#A1C913] text-[#183e26] px-5 py-2 rounded-full font-bold hover:bg-[#8eb311] transition-colors"
              >
                Orçamento
              </a>
            </div>

            <div className="lg:hidden flex items-center">
              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="text-stone-200 p-2.5 -mr-2.5 rounded-lg"
                aria-label={isMenuOpen ? "Fechar menu" : "Abrir menu"}
                aria-expanded={isMenuOpen}
              >
                {isMenuOpen ? (
                  <X className="h-6 w-6" />
                ) : (
                  <Menu className="h-6 w-6" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              className="lg:hidden bg-[#183e26] border-b border-[#183e26] px-4 pt-2 pb-4 space-y-1 shadow-lg overflow-hidden"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              {HEADER_LINKS.map((link) => (
                <a
                  key={link.slug}
                  href={pageHref(link.slug)}
                  onClick={() => setIsMenuOpen(false)}
                  className="block px-3 py-3 text-stone-200 hover:text-white font-medium"
                >
                  {link.name}
                </a>
              ))}
              <a
                href="#contato"
                onClick={() => setIsMenuOpen(false)}
                className="block px-3 py-3 text-[#A1C913] font-bold"
              >
                Orçamento
              </a>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      <main id="main-content">
      {/* Hero Section */}
      <section id="sobre" className="relative min-h-[100svh] pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden">
        {siteImages.hero !== initialImages.hero && (
          <div className="absolute inset-0 z-0">
            <img
              {...responsiveImage(siteImages.hero, [480, 800, 1200, 1600])}
              sizes="100vw"
              loading="eager"
              fetchPriority="high"
              alt=""
              className="w-full h-full object-cover object-center [filter:saturate(.85)_brightness(.98)_contrast(1.05)]"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,28,18,.44)_0%,rgba(9,28,18,.54)_58%,rgba(9,28,18,.68)_100%)]"></div>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            className="text-center max-w-3xl mx-auto"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          >
            <span className="inline-block py-1 px-3 rounded-full bg-brand-500/20 text-brand-100 border border-brand-400/30 text-sm font-semibold tracking-wider mb-6 backdrop-blur-sm">
              QUALIDADE E CONFIABILIDADE DESDE 1992
            </span>
            <h1 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight mb-6 leading-tight">
              Eucalipto{" "}
              <span className="text-brand-400">Citriodora</span> Tratado
            </h1>
            <p className="text-lg md:text-xl text-stone-200 mb-10 leading-relaxed">
              A Eucalyptus Tratados, em Laranjal Paulista (SP), fornece postes,
              mourões, palanques e madeira serrada de eucalipto citriodora
              tratado em autoclave com CCA, conforme a ABNT NBR 9480, com 10
              anos de garantia.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a
                href="#contato"
                className="bg-brand-500 text-[#183e26] px-8 py-4 rounded-full font-bold text-lg hover:bg-brand-400 transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2"
              >
                Pedir orçamento <ChevronRight className="h-5 w-5" />
              </a>
              <a
                href={pageHref("produtos")}
                className="bg-white/10 text-white border-2 border-white/20 backdrop-blur-sm px-8 py-4 rounded-full font-bold text-lg hover:bg-white/20 transition-all flex items-center justify-center"
              >
                Ver produtos e medidas
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12 bg-[#183e26] text-brand-50 relative z-20 -mt-8 mx-4 md:mx-auto max-w-6xl rounded-2xl shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 px-8">
          <motion.div className="text-center" {...fadeIn}>
            <div className="text-4xl font-black mb-2">30+ Anos</div>
            <div className="text-brand-200 font-medium">
              de experiência no mercado
            </div>
          </motion.div>
          <motion.div className="text-center" {...fadeIn}>
            <div className="text-4xl font-black mb-2">10 Anos</div>
            <div className="text-brand-200 font-medium">
              de garantia nos produtos
            </div>
          </motion.div>
          <motion.div className="text-center" {...fadeIn}>
            <div className="text-4xl font-black mb-2">100%</div>
            <div className="text-brand-200 font-medium">
              madeira de reflorestamento
            </div>
          </motion.div>
        </div>
      </section>

      {/* Products */}
      <section id="produtos" className="py-20 md:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-10 md:mb-14">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#5b6906] mb-4">
              <span className="h-px w-8 bg-[#8ba41b]" aria-hidden="true" /> Nossa linha de produtos
            </span>
            <h2 className="text-3xl md:text-5xl font-bold leading-[1.12] tracking-tight text-[#183e26] mb-5">
              Produtos de Eucalipto Citriodora Tratado
            </h2>
            <p className="text-base md:text-lg leading-relaxed text-stone-700 max-w-2xl">
              Peças roliças e serradas tratadas em autoclave, com medidas pela
              NBR 9480 e 10 anos de garantia. Veja medidas e pesos de cada linha.
            </p>
          </div>
          <div className="grid gap-4 md:gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {HOME_PRODUCTS.map((product) => {
              const photo = gallerySnapshot.rows[product.photoIndex];
              return (
              <a
                key={product.slug}
                href={pageHref(product.slug)}
                className="group flex h-full flex-col overflow-hidden rounded-3xl border border-[#e1e7dc] bg-white shadow-[0_2px_12px_rgba(24,62,38,0.03)] transition-all duration-200 hover:-translate-y-1 hover:border-[#9bab73] hover:shadow-[0_18px_36px_rgba(24,62,38,0.10)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#5b6906]"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#eef3e6]">
                  <img src={product.photoUrl ?? photo.url} alt={product.photoAlt ?? photo.alt} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="flex flex-1 flex-col p-6 md:p-7">
                  <div className="mb-4 self-start rounded-full bg-[#f1f5e8] px-3 py-1.5 text-xs font-bold text-[#526610]">{product.size}</div>
                  <h3 className="text-xl md:text-[1.35rem] leading-snug font-bold text-[#183e26] mb-3">{product.name}</h3>
                  <p className="text-sm md:text-base leading-relaxed text-stone-700 mb-7">{product.desc}</p>
                  <span className="mt-auto flex items-center justify-between border-t border-[#e9ede6] pt-5 font-bold text-[#183e26]">
                    Ver medidas <ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </div>
              </a>
            )})}
          </div>
        </div>
      </section>

      {/* Why Choose Us / Citriodora */}
      <section id="citriodora" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <motion.div {...fadeIn}>
              <h2 className="text-3xl md:text-4xl font-bold text-stone-900 mb-6">
                Por que trabalhamos com{" "}
                <span className="text-[#365414]">Eucalyptus Citriodora</span>?
              </h2>
              <p className="text-lg text-stone-700 mb-8">
                O Eucalyptus Citriodora é reconhecido como a espécie mais
                resistente e durável do mercado brasileiro. Suas características
                únicas o tornam a escolha ideal para tratamento em autoclave.
              </p>

              <ul className="space-y-4">
                {[
                  "Fibras retorcidas que aumentam a resistência estrutural",
                  "Praticamente não racha, sem precisar de chapas anti-rachadura",
                  "Melhor absorção do tratamento preservativo CCA",
                  "Descascamento manual que preserva a beleza natural da madeira, sem marcas de máquinas",
                  "Durabilidade superior a 20-30 anos, em contato com solo (Padrão ABNT, NBR 9480)",
                  "Laudo de retenção de CCA emitido pelo IPT (Instituto de Pesquisas Tecnológicas)",
                  "Densidade e resistência mecânica superiores",
                  "Ideal para uso em ambientes externos e rurais",
                ].map((item, index) => (
                  <motion.li
                    key={index}
                    className="flex items-center gap-4 p-4 rounded-xl border border-transparent hover:border-brand-100 hover:bg-brand-50/50 transition-colors cursor-default"
                    initial={{ opacity: 0, x: -18 }}
                    whileInView={{
                      opacity: 1,
                      x: 0,
                      transition: { type: "spring", stiffness: 180, damping: 22, delay: index * 0.035 }
                    }}
                    viewport={{ once: true, margin: "-20px" }}
                    whileHover={{ scale: 1.02, x: 5 }}
                  >
                    <motion.div
                      className="bg-brand-100 p-2 rounded-full flex-shrink-0"
                      whileHover={{ rotate: 15, scale: 1.1 }}
                    >
                      <CheckCircle2 className="h-6 w-6 text-brand-600" />
                    </motion.div>
                    <span className="text-stone-700 font-medium text-lg">{item}</span>
                  </motion.li>
                ))}
              </ul>
              <p className="mt-8">
                <a href={pageHref("eucalipto-citriodora")} className="inline-flex items-center gap-1 font-bold text-[#183e26] underline underline-offset-4 hover:text-brand-700">Por que o citriodora praticamente não racha <ChevronRight className="w-4 h-4" /></a>
              </p>
            </motion.div>

            <motion.div
              className="relative h-[500px] rounded-2xl overflow-hidden shadow-2xl"
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.32, ease: "easeOut" }}
            >
              <img
                {...responsiveImage(siteImages.about, [480, 800, 1200])}
                sizes="(min-width: 1024px) 50vw, 100vw"
                loading="lazy"
                decoding="async"
                alt="Carga de toras de eucalipto citriodora tratado em autoclave com CCA"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-stone-900/80 to-transparent flex items-end p-8">
                <div>
                  <div className="text-brand-400 font-bold tracking-wider uppercase text-sm mb-1">
                    A ESPÉCIE MAIS RESISTENTE DO BRASIL
                  </div>
                  <div className="text-white text-2xl font-bold">
                    Eucalipto Citriodora
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Treatment Process */}
      <section id="processo" className="py-24 bg-stone-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            className="text-center max-w-3xl mx-auto mb-16"
            {...fadeIn}
          >
            <h2 className="text-3xl md:text-4xl font-bold text-stone-900 mb-4">
              Processo de Tratamento em Autoclave
            </h2>
            <p className="text-lg text-stone-700">
              Nosso processo de imunização segue rigorosamente as normas ABNT e
              NBR 9480, garantindo máxima proteção contra cupins, fungos e
              umidade.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                icon: <TreePine className="h-8 w-8 text-brand-600" />,
                title: "Seleção e Preparo",
                desc: "Eucalipto Citriodora selecionado de áreas certificadas. Madeira cortada sob medida e descascada artesanalmente.",
              },
              {
                icon: <Droplets className="h-8 w-8 text-brand-600" />,
                title: "Secagem",
                desc: "30 a 60 dias de secagem controlada ao ar livre para atingir o nível ideal de umidade antes do tratamento.",
              },
              {
                icon: <ShieldCheck className="h-8 w-8 text-brand-600" />,
                title: "Autoclave (Célula Cheia)",
                desc: "Remoção do ar e umidade das células. Alta pressão de até 18 kg/cm² para injeção do preservativo CCA.",
              },
              {
                icon: <CheckCircle2 className="h-8 w-8 text-brand-600" />,
                title: "Fixação e Garantia",
                desc: "20 dias de repouso para fixação completa. Eucalipto tratado com 10 anos de garantia, pronto para uso.",
              },
            ].map((step, index) => (
              <motion.div
                key={index}
                className="bg-white p-8 rounded-2xl shadow-sm border border-stone-200 hover:shadow-lg transition-shadow relative"
                initial={{ opacity: 0, x: -24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ type: "spring", stiffness: 160, damping: 22, delay: index * 0.05 }}
                whileHover={{ y: -5, scale: 1.02 }}
              >
                <div className="absolute -top-5 -left-5 w-10 h-10 bg-brand-100 text-brand-700 rounded-full flex items-center justify-center font-bold text-lg border-4 border-stone-100">
                  {index + 1}
                </div>
                <div className="bg-brand-50 w-16 h-16 rounded-xl flex items-center justify-center mb-6">
                  {step.icon}
                </div>
                <h3 className="text-xl font-bold text-stone-900 mb-3">
                  {step.title}
                </h3>
                <p className="text-stone-700">{step.desc}</p>
              </motion.div>
            ))}
          </div>
          <p className="text-center mt-12">
            <a href={pageHref("tratamento-em-autoclave")} className="inline-flex items-center gap-1 font-bold text-[#183e26] underline underline-offset-4 hover:text-brand-700">Veja o processo completo de tratamento em autoclave <ChevronRight className="w-4 h-4" /></a>
          </p>
        </div>
      </section>

      {/* Measurement Standards */}
      <section id="normas" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div className="bg-[#183e26] rounded-3xl overflow-hidden shadow-2xl" {...fadeIn}>
            <div className="grid grid-cols-1 lg:grid-cols-2">
              <div className="p-12 lg:p-16 flex flex-col justify-center">
                <div className="flex items-center gap-3 mb-6">
                  <Ruler className="h-8 w-8 text-brand-400" />
                  <h2 className="text-3xl font-bold text-white">
                    Padrão ABNT NBR 9480
                  </h2>
                </div>
                <p className="text-brand-100 text-lg mb-8 leading-relaxed">
                  Todas as nossas medidas seguem rigorosamente a norma ABNT NBR
                  9480 para medição de postes de madeira.
                </p>
                <div className="space-y-6">
                  <div className="bg-black/20 p-6 rounded-xl border border-white/10">
                    <h3 className="text-white font-bold mb-2">
                      Medição pelo Topo
                    </h3>
                    <p className="text-brand-200 text-sm">
                      Esta é a medida de venda. Sempre medimos pelo diâmetro da
                      ponta mais fina do poste (topo), seguindo a NBR 9480.
                    </p>
                  </div>
                  <div className="bg-black/20 p-6 rounded-xl border border-white/10">
                    <h3 className="text-white font-bold mb-2">
                      Variação da Base
                    </h3>
                    <p className="text-brand-200 text-sm">
                      A base é naturalmente mais grossa e varia conforme o
                      crescimento da árvore. Não é usada como medida padrão.
                    </p>
                  </div>
                  <div className="bg-black/20 p-6 rounded-xl border border-white/10">
                    <h3 className="text-white font-bold mb-2">
                      Laudo de retenção de CCA
                    </h3>
                    <p className="text-brand-200 text-sm">
                      O IPT (Instituto de Pesquisas Tecnológicas) mediu a retenção do preservativo na nossa madeira: de 6,8 a 10,4 kg/m³ nas amostras ensaiadas.{" "}
                      <a href={`${pageHref("tratamento-em-autoclave")}#laudo`} className="underline font-semibold hover:text-white">Ver o laudo</a>.
                    </p>
                  </div>
                </div>
                <p className="mt-8">
                  <a href={pageHref("norma-nbr-9480")} className="inline-flex items-center gap-1 font-bold text-brand-300 underline underline-offset-4 hover:text-white">Como medir postes e mourões pela NBR 9480 <ChevronRight className="w-4 h-4" /></a>
                </p>
              </div>
              <div className="bg-stone-100 p-12 flex flex-col gap-8 items-center justify-center relative">
                <div
                  className="absolute inset-0 opacity-10"
                  style={{
                    backgroundImage:
                      "radial-gradient(#047857 2px, transparent 2px)",
                    backgroundSize: "30px 30px",
                  }}
                ></div>
                <motion.div
                  className="relative z-10 bg-white p-3 rounded-2xl shadow-xl w-full max-w-xl"
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.32, ease: "easeOut" }}
                >
                  <div className="overflow-hidden rounded-xl bg-stone-50">
                    <img
                      {...responsiveImage(siteImages.medicao, [480, 800, 1200])}
                      sizes="(min-width: 1024px) 50vw, 100vw"
                      loading="lazy"
                      decoding="async"
                      alt="Medição de poste de eucalipto pelo diâmetro do topo, conforme a NBR 9480"
                      className="block w-full h-auto"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </motion.div>
                <motion.figure
                  className="relative z-10 w-full max-w-sm"
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.32, ease: "easeOut" }}
                >
                  <img
                    src={MEDINDO_FOTO}
                    width={598}
                    height={598}
                    loading="lazy"
                    decoding="async"
                    alt="Funcionária da Eucalyptus Tratados medindo com paquímetro o diâmetro do topo de um poste de eucalipto tratado"
                    className="w-full h-auto rounded-2xl shadow-xl"
                    referrerPolicy="no-referrer"
                  />
                  <figcaption className="mt-2 text-center text-sm text-stone-600">
                    Medimos o diâmetro do topo de cada peça.
                  </figcaption>
                </motion.figure>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Environmental Commitment */}
      <section className="py-20 bg-gradient-to-br from-[#2d5016] to-[#183e26] text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-20 -mr-20 opacity-10">
          <Leaf className="w-96 h-96" />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <motion.div {...fadeIn}>
              <h2 className="text-3xl md:text-4xl font-bold mb-6">
                Compromisso Ambiental
              </h2>
              <p className="text-brand-100 text-lg mb-8">
                Toda nossa madeira é proveniente de áreas de reflorestamento
                certificadas, contribuindo para a preservação do meio ambiente.
              </p>
              <ul className="space-y-4">
                <li className="flex items-center gap-3">
                  <div className="bg-white/10 p-2 rounded-full">
                    <CheckCircle2 className="h-5 w-5 text-brand-400" />
                  </div>
                  <span className="font-medium">
                    Madeira 100% de áreas de reflorestamento certificadas
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="bg-white/10 p-2 rounded-full">
                    <CheckCircle2 className="h-5 w-5 text-brand-400" />
                  </div>
                  <span className="font-medium">
                    Recurso renovável com ciclo sustentável do cultivo à
                    colheita
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="bg-white/10 p-2 rounded-full">
                    <CheckCircle2 className="h-5 w-5 text-brand-400" />
                  </div>
                  <span className="font-medium">
                    Retira e retém dióxido de carbono da atmosfera
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="bg-white/10 p-2 rounded-full">
                    <CheckCircle2 className="h-5 w-5 text-brand-400" />
                  </div>
                  <span className="font-medium">
                    Diminui a pressão sobre matas nativas brasileiras
                  </span>
                </li>
              </ul>
            </motion.div>
            <motion.div
              className="w-full"
              initial={{ opacity: 0, x: 14 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.32, ease: "easeOut" }}
            >
              <img
                {...responsiveImage(siteImages.sust1, [480, 800, 1200])}
                sizes="(min-width: 1024px) 50vw, 100vw"
                loading="lazy"
                decoding="async"
                alt="Área de reflorestamento de eucalipto"
                className="rounded-3xl aspect-[16/10] w-full object-cover shadow-2xl"
                referrerPolicy="no-referrer"
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Gallery Section */}
      <section id="galeria" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div className="text-center mb-12" {...fadeIn}>
            <h2 className="text-3xl md:text-4xl font-bold text-stone-900 mb-4">
              Nossa Estrutura e Produtos
            </h2>
            <p className="text-lg text-stone-700 max-w-2xl mx-auto">
              Conheça um pouco mais sobre o nosso processo de tratamento e a
              qualidade da madeira que entregamos.
            </p>
          </motion.div>

          {/* Gallery Tabs Header Hint */}
          <div className="text-center mb-6">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 border border-brand-200 text-[#183e26] text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-brand-700" aria-hidden="true" /> Explore por categoria
            </span>
          </div>

          {/* Gallery Tabs */}
          <div className="p-2 bg-stone-50 rounded-2xl border border-stone-200 shadow-sm max-w-3xl mx-auto flex flex-wrap justify-center gap-2 mb-12">
            {[
              { id: "destaques", label: "Destaques", icon: <Sparkles className="w-4 h-4" /> },
              { id: "rural", label: "Construção Rural", icon: <Fence className="w-4 h-4" /> },
              { id: "civil", label: "Construção Civil", icon: <Hammer className="w-4 h-4" /> },
              { id: "paisagismo", label: "Paisagismo", icon: <Sprout className="w-4 h-4" /> },
              { id: "ideias", label: "Nossas Madeiras", icon: <TreePine className="w-4 h-4" /> },
            ].map((tab) => {
              const isActive = activeGalleryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveGalleryTab(tab.id as any)}
                  className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all duration-200 cursor-pointer transform hover:scale-[1.03] active:scale-[0.97] ${
                    isActive
                      ? "bg-[#183e26] text-white shadow-md shadow-brand-600/20"
                      : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-100 hover:border-stone-300 hover:text-brand-700"
                  }`}
                >
                  <span className={isActive ? "text-white" : "text-stone-400 group-hover:text-brand-500 transition-colors"}>
                    {tab.icon}
                  </span>
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {galleryItems.map((item, idx) => (
              <motion.div
                key={item.url}
                className="relative aspect-square rounded-2xl overflow-hidden shadow-md group"
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.28, delay: idx * 0.04, ease: "easeOut" }}
              >
                <img
                  src={item.url}
                  loading="lazy"
                  decoding="async"
                  alt={item.alt || "Eucalipto citriodora tratado em projeto da Eucalyptus Tratados"}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                  referrerPolicy="no-referrer"
                />
              </motion.div>
            ))}
            {galleryItems.length === 0 && (
              <div className="col-span-full py-12 text-center text-stone-600">
                Nenhuma imagem nesta categoria.
              </div>
            )}
          </div>
          <div className="mt-12 flex flex-col sm:flex-row gap-4 sm:gap-10 justify-center items-center">
            <a href={pageHref("cerca-de-eucalipto-tratado")} className="inline-flex items-center gap-1 font-bold text-[#183e26] underline underline-offset-4 hover:text-brand-700">Guia: como fazer cerca de eucalipto tratado <ChevronRight className="w-4 h-4" /></a>
            <a href={pageHref("construcoes-com-eucalipto-tratado")} className="inline-flex items-center gap-1 font-bold text-[#183e26] underline underline-offset-4 hover:text-brand-700">Galpões, currais e pergolados com eucalipto <ChevronRight className="w-4 h-4" /></a>
          </div>
        </div>
      </section>

      {/* Blog */}
      {LATEST_POSTS.length > 0 && (
        <section id="blog" className="py-24 bg-stone-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold text-stone-900 mb-4">
                Do nosso blog
              </h2>
              <p className="text-lg text-stone-700 max-w-2xl mx-auto">
                Guias práticos para escolher, calcular e instalar eucalipto
                tratado. Artigos novos todo mês.
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {LATEST_POSTS.map((post) => (
                <a
                  key={post.slug}
                  href={pageHref(post.slug)}
                  className="group flex flex-col bg-white border border-stone-200 rounded-2xl p-6 hover:border-brand-500 hover:shadow-lg transition-all"
                >
                  <p className="text-sm font-semibold text-brand-800 mb-2">
                    {post.category} · <time dateTime={post.date}>{post.dateLabel}</time>
                  </p>
                  <h3 className="text-xl font-bold text-[#183e26] mb-2">{post.title}</h3>
                  <p className="text-stone-700 mb-4 flex-1">{post.description}</p>
                  <span className="inline-flex items-center gap-1 font-bold text-[#183e26] group-hover:gap-2 transition-all">
                    Ler artigo <ChevronRight className="w-4 h-4" />
                  </span>
                </a>
              ))}
            </div>
            <p className="text-center mt-10">
              <a href={pageHref("blog")} className="inline-flex items-center gap-1 font-bold text-[#183e26] underline underline-offset-4 hover:text-brand-700">
                Ver todos os artigos <ChevronRight className="w-4 h-4" />
              </a>
            </p>
          </div>
        </section>
      )}

      <section id="contato" className="py-24 bg-stone-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
            <motion.div {...fadeIn}>
              <h2 className="text-3xl md:text-4xl font-bold text-stone-900 mb-6">
                Solicite seu Orçamento
              </h2>
              <p className="text-lg text-stone-700 mb-10">
                Preencha o formulário ou entre em contato diretamente. Nossa
                equipe está pronta para atender você com as melhores soluções em
                eucalipto tratado.
              </p>

              <div className="space-y-6 mb-10">
                <a
                  href="https://wa.me/5515996854945"
                  onClick={(e) => { e.preventDefault(); if (typeof window !== "undefined" && (window as any).dataLayer) (window as any).dataLayer.push({ event: "whatsapp_click", source: "contact_section" }); abrirWhatsApp("contact_section", undefined, e.currentTarget); }}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-4 group cursor-pointer"
                >
                  <div className="bg-brand-100 p-4 rounded-full text-brand-600 group-hover:bg-brand-200 transition-colors">
                    <Phone className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-sm text-stone-700 font-medium">
                      Telefone / WhatsApp
                    </div>
                    <div className="text-lg font-bold text-stone-900 group-hover:text-brand-600 transition-colors">
                      (15) 3283-1253 / (15) 99685-4945
                    </div>
                  </div>
                </a>
                <a
                  href="mailto:vendas@eucalyptustratados.com.br"
                  className="flex items-center gap-4 group cursor-pointer"
                >
                  <div className="bg-brand-100 p-4 rounded-full text-brand-600 group-hover:bg-brand-200 transition-colors">
                    <Mail className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-sm text-stone-700 font-medium">
                      Email
                    </div>
                    <div className="text-lg font-bold text-stone-900 group-hover:text-brand-600 transition-colors break-all">
                      vendas@eucalyptustratados.com.br
                    </div>
                  </div>
                </a>
                <a
                  href="https://maps.app.goo.gl/6pimRc4R7dyMVghZ7?g_st=ic"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-4 group cursor-pointer"
                >
                  <div className="bg-brand-100 p-4 rounded-full text-brand-600 group-hover:bg-brand-200 transition-colors">
                    <MapPin className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-sm text-stone-700 font-medium">
                      Endereço
                    </div>
                    <div className="text-lg font-bold text-stone-900 group-hover:text-brand-600 transition-colors">
                      Estrada do Moinho Km 2.1, Laranjal Paulista
                    </div>
                  </div>
                </a>
                <a
                  href="https://share.google/hQkp3RdFSdnMS4v39"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-4 group cursor-pointer"
                >
                  <div className="bg-brand-100 p-4 rounded-full text-brand-600 group-hover:bg-brand-200 transition-colors">
                    <Star className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-sm text-stone-700 font-medium">
                      Avaliações no Google
                    </div>
                    <div className="text-lg font-bold text-stone-900 group-hover:text-brand-600 transition-colors">
                      Veja o que nossos clientes dizem
                    </div>
                  </div>
                </a>
              </div>
            </motion.div>

            <motion.div
              className="bg-white p-8 md:p-10 rounded-3xl shadow-xl border border-stone-100"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.32, ease: "easeOut" }}
            >
              <form
                className="space-y-6"
                action="https://formsubmit.co/madeiratratada@icloud.com"
                method="POST"
                onSubmit={() => {
                  if (typeof window !== 'undefined' && (window as any).dataLayer) {
                    (window as any).dataLayer.push({ event: 'form_submit_attempt', form_name: 'orcamento' });
                  }
                }}
              >
                {/* Configurações do FormSubmit */}
                <input type="hidden" name="_subject" value="Novo Orçamento pelo Site!" />
                <input type="hidden" name="_template" value="table" />
                <input type="hidden" name="_captcha" value="false" />
                <input type="hidden" name="_cc" value="contatoeucaliptotratado@gmail.com" />

                <div>
                  <label
                    htmlFor="nome"
                    className="block text-sm font-medium text-stone-700 mb-2"
                  >
                    Nome Completo
                  </label>
                  <input
                    type="text"
                    id="nome"
                    name="nome"
                    autoComplete="name"
                    required
                    className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-all"
                    placeholder="Seu nome"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label
                      htmlFor="telefone"
                      className="block text-sm font-medium text-stone-700 mb-2"
                    >
                      Telefone / WhatsApp
                    </label>
                    <input
                      type="tel"
                      id="telefone"
                      name="telefone"
                      autoComplete="tel"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-all"
                      placeholder="(15) 99685-4945"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="email"
                      className="block text-sm font-medium text-stone-700 mb-2"
                    >
                      Email
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      autoComplete="email"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-all"
                      placeholder="seu@email.com"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="cidade"
                    className="block text-sm font-medium text-stone-700 mb-2"
                  >
                    Cidade
                  </label>
                  <input
                    type="text"
                    id="cidade"
                    name="cidade"
                    autoComplete="address-level2"
                    required
                    className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-all"
                    placeholder="Sua cidade"
                  />
                </div>
                <div>
                  <label
                    htmlFor="mensagem"
                    className="block text-sm font-medium text-stone-700 mb-2"
                  >
                    Mensagem
                  </label>
                  <textarea
                    id="mensagem"
                    name="mensagem"
                    required
                    rows={4}
                    className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-all resize-none"
                    placeholder="Descreva o que você precisa... (medidas, quantidade, aplicação)"
                  ></textarea>
                </div>
                <button
                  type="submit"
                  className="w-full bg-brand-500 text-[#183e26] py-4 rounded-xl font-bold text-lg hover:bg-brand-600 transition-colors shadow-md"
                >
                  Enviar pedido de orçamento
                </button>
                <a
                  href="https://wa.me/5515996854945?text=Olá! Gostaria de solicitar um orçamento."
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    if (typeof window !== "undefined" && (window as any).dataLayer) (window as any).dataLayer.push({ event: "whatsapp_click", source: "quote_form" });
                    abrirWhatsApp("quote_form", "Olá! Gostaria de solicitar um orçamento.", e.currentTarget);
                  }}
                  className="mt-3 w-full flex items-center justify-center gap-2 bg-[#25D366] text-white py-4 rounded-xl font-bold text-lg hover:bg-[#128C7E] transition-colors shadow-md"
                >
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" /></svg>
                  Chamar no WhatsApp
                </a>
              </form>
            </motion.div>
          </div>
        </div>
      </section>

      </main>
      {/* Footer */}
      <footer className="bg-[#183e26] text-stone-300 py-12 border-t border-[#143320] relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div>
              <Logo />
              <p className="mt-4"><a className="inline-block py-1.5 hover:text-white" href="https://maps.app.goo.gl/6pimRc4R7dyMVghZ7" target="_blank" rel="noopener noreferrer" aria-label="Ver Estrada do Moinho Km 2.1, Laranjal Paulista, no Google Maps">Estrada do Moinho Km 2.1<br />Laranjal Paulista - SP</a></p>
              <p className="mt-2 flex flex-col items-start">
                <a className="inline-block py-1.5 hover:text-white" href="https://wa.me/5515996854945" target="_blank" rel="noopener noreferrer" onClick={(e) => { e.preventDefault(); abrirWhatsApp("footer", undefined, e.currentTarget); }}>WhatsApp (15) 99685-4945</a>
                <a className="inline-block py-1.5 hover:text-white" href="tel:+551532831253">Tel. (15) 3283-1253</a>
                <a className="inline-block py-1.5 hover:text-white break-all" href="mailto:vendas@eucalyptustratados.com.br">vendas@eucalyptustratados.com.br</a>
                <a className="inline-block py-1.5 text-[#A1C913] hover:text-white font-semibold" href="https://share.google/hQkp3RdFSdnMS4v39" target="_blank" rel="noopener noreferrer">★ Avaliações no Google</a>
              </p>
            </div>
            {FOOTER_GROUPS.map((group) => (
              <nav key={group.title} aria-label={group.title}>
                <h2 className="text-white font-bold mb-3 text-base">{group.title}</h2>
                <ul className="space-y-1">
                  {group.links.map((link) => (
                    <li key={link.slug}>
                      <a className="inline-block py-1.5 hover:text-white transition-colors" href={pageHref(link.slug)}>{link.name}</a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          <div className="mt-10 pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-stone-400">
            <div>Qualidade e confiabilidade desde 1992</div>
            <div className="flex items-center gap-2">
              © 2026 Eucalyptus Tratados. Todos os direitos reservados.
              <button
                onClick={() => setIsLoginModalOpen(true)}
                className="opacity-70 hover:opacity-100 transition-opacity p-2 -m-1" aria-label="Acesso restrito"
                title="Acesso Restrito"
              >
                <Lock className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </footer>

      {isLoginModalOpen && (
        <Suspense fallback={null}>
          <AdminLoginModal
            isOpen={isLoginModalOpen}
            onClose={() => setIsLoginModalOpen(false)}
            onLoginSuccess={() => setIsAdminLoggedIn(true)}
          />
        </Suspense>
      )}


      {/* Floating WhatsApp Button */}
      <aside aria-label="Contato rápido pelo WhatsApp">
      <a
        href="https://wa.me/5515996854945?text=Olá! Gostaria de solicitar um orçamento."
        onClick={(e) => {
          e.preventDefault();
          if (typeof window !== 'undefined' && (window as any).dataLayer) {
            (window as any).dataLayer.push({ event: 'whatsapp_click', source: 'floating_button' });
          }
          abrirWhatsApp('floating_button', 'Olá! Gostaria de solicitar um orçamento.', e.currentTarget);
        }}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-50 bg-[#25D366] text-white p-4 rounded-full shadow-2xl hover:bg-[#128C7E] transition-all hover:scale-110 flex items-center justify-center group"
        aria-label="Falar com um vendedor no WhatsApp"
        title="Falar com um vendedor"
      >
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="currentColor"
          className="w-6 h-6"
          aria-hidden="true"
        >
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
        </svg>
        <span className="absolute right-full mr-3 bg-white text-stone-900 px-3 py-1 rounded-lg text-sm font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg border border-stone-100 pointer-events-none">
          Falar com um vendedor
        </span>
      </a>
      </aside>
    </div>
    </MotionConfig>
  );
}
