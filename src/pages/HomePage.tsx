import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Instagram, MapPin, MessageCircle, Paintbrush, Star } from 'lucide-react';
import { getProjects, getServices, getSettings, getTeamMembers, getTestimonials } from '../services/contentService';
import { Footer, PublicHeader } from '../components/PublicLayout';
import { Seo } from '../components/Seo';
import { PaintDecorations } from '../components/PaintDecorations';
import { BeforeAfter } from '../components/BeforeAfter';
import { ClientAdviceVideo } from '../components/ClientAdviceVideo';
import { VisitRequestForm } from '../components/VisitRequestForm';
import { PreQuoteForm } from '../components/PreQuoteForm';
import { whatsappUrl } from '../lib/utils';
import { supabase } from '../lib/supabase';

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-80px' },
  transition: { duration: 0.55, ease: 'easeOut' },
};

export function HomePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [authStatus, setAuthStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (!supabase) return;

    const params = new URLSearchParams(window.location.search);
    const pendingOAuth = window.sessionStorage.getItem('pintarbh_oauth_pending') === '1';
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const isAuthReturn = pendingOAuth || params.has('code') || params.has('token_hash') || params.has('error') || hashParams.has('access_token') || hashParams.has('refresh_token');
    if (!isAuthReturn) return;

    setAuthStatus('loading');
    let redirected = false;

    const finishLogin = () => {
      if (redirected) return;
      redirected = true;
      window.sessionStorage.removeItem('pintarbh_oauth_pending');
      setAuthStatus('success');
      window.history.replaceState({}, document.title, '/');
      window.setTimeout(() => {
        void navigate({ to: '/orcamento', replace: true });
      }, 1100);
    };

    const finishError = (message: string) => {
      if (redirected) return;
      redirected = true;
      window.sessionStorage.removeItem('pintarbh_oauth_pending');
      setAuthError(message);
      setAuthStatus('error');
    };

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
        finishLogin();
      }
    });

    const errorDescription = params.get('error_description') || params.get('error');
    if (errorDescription) {
      finishError(errorDescription.replace(/\+/g, ' '));
      data.subscription.unsubscribe();
      return () => undefined;
    }

    const fallbackTimer = window.setTimeout(async () => {
      if (redirected) return;
      const { data: sessionData, error } = await supabase.auth.getSession();
      if (error) {
        finishError(error.message);
      } else if (sessionData.session) {
        finishLogin();
      } else {
        finishError('Não foi possível concluir o login. Tente novamente.');
      }
    }, 6000);

    return () => {
      window.clearTimeout(fallbackTimer);
      data.subscription.unsubscribe();
    };
  }, [navigate]);
  const settingsQuery = useQuery({ queryKey: ['settings'], queryFn: getSettings, staleTime: 0, refetchOnWindowFocus: true });
  const servicesQuery = useQuery({ queryKey: ['services'], queryFn: getServices, staleTime: 0, refetchOnWindowFocus: true });
  const projectsQuery = useQuery({ queryKey: ['projects'], queryFn: getProjects, staleTime: 0, refetchOnWindowFocus: true });
  const testimonialsQuery = useQuery({ queryKey: ['testimonials'], queryFn: getTestimonials, staleTime: 0, refetchOnWindowFocus: true });
  const teamQuery = useQuery({ queryKey: ['team'], queryFn: getTeamMembers, staleTime: 0, refetchOnWindowFocus: true });

  useEffect(() => {
    const refreshOnReturn = () => {
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      void queryClient.invalidateQueries({ queryKey: ['services'] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['testimonials'] });
      void queryClient.invalidateQueries({ queryKey: ['team'] });
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) refreshOnReturn();
    };

    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [queryClient]);
  const settings = settingsQuery.data;
  const playlistLink = settings?.playlistButtonLink?.trim() || '';
  const services = servicesQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const testimonials = testimonialsQuery.data ?? [];
  const team = teamQuery.data ?? [];
  const galleryItems = [...(settings?.galleryItems ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const beforeAfterProjects = projects.filter((project) => project.beforeAfterEnabled && project.beforeImage && project.afterImage);
  const adviceVideoEmbed = (() => {
    const raw = settings?.adviceVideoUrl?.trim() || '';
    if (!raw) return null;
    try {
      const parsed = new URL(raw);
      const host = parsed.hostname.replace(/^www\./, '');
      if (host === 'youtube.com' || host === 'youtu.be') {
        const id = host === 'youtu.be'
          ? parsed.pathname.split('/').filter(Boolean)[0]
          : parsed.searchParams.get('v') || parsed.pathname.split('/').filter(Boolean)[1];
        if (id) return { type: 'iframe' as const, src: `https://www.youtube.com/embed/${id}` };
      }
      if (host === 'vimeo.com') {
        const id = parsed.pathname.split('/').filter(Boolean).pop();
        if (id && /^\d+$/.test(id)) return { type: 'iframe' as const, src: `https://player.vimeo.com/video/${id}` };
      }
      return { type: 'video' as const, src: raw };
    } catch {
      return { type: 'video' as const, src: raw };
    }
  })();

  if (settingsQuery.isError) {
    return <div className="grid min-h-screen place-items-center bg-white px-5 text-center text-sm text-zinc-600">Não foi possível carregar o conteúdo do site. Atualize a página e tente novamente.</div>;
  }

  if (!settings) return <div className="grid min-h-screen place-items-center text-sm text-zinc-500">Carregando PintarBH...</div>;

  return (
    <div className="bg-white text-zinc-950">
      {authStatus !== 'idle' && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-white/95 px-5 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-soft ring-1 ring-zinc-200">
            {authStatus === 'loading' && <><div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-900" /><h2 className="mt-5 text-2xl font-semibold">Finalizando seu login</h2><p className="mt-3 text-sm leading-6 text-zinc-500">Só um instante, estamos confirmando seu acesso.</p></>}
            {authStatus === 'success' && <><div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-7 w-7" /></div><h2 className="mt-5 text-2xl font-semibold">Login realizado com sucesso!</h2><p className="mt-3 text-sm leading-6 text-zinc-500">Seu acesso foi confirmado. Vamos abrir seu orçamento.</p></>}
            {authStatus === 'error' && <><div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600"><span className="text-xl font-semibold">!</span></div><h2 className="mt-5 text-2xl font-semibold">Não foi possível concluir o login</h2><p className="mt-3 text-sm leading-6 text-red-600">{authError}</p><button type="button" className="button-primary mt-6 w-full" onClick={() => { window.history.replaceState({}, document.title, '/'); window.location.reload(); }}>Tentar novamente</button></>}
          </div>
        </div>
      )}
      <Seo title={settings.seoTitle} description={settings.seoDescription} image={settings.heroImage} />
      <PublicHeader settings={settings} />

      <main>
        <section className="relative overflow-hidden">
          <div className="rainbow-arc mx-auto grid max-w-7xl items-center gap-4 px-5 pb-12 pt-8 md:gap-6 md:px-8 md:py-20 lg:grid-cols-[0.95fr_1.05fr] lg:gap-8 lg:px-12 lg:py-24">
            <motion.div initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="text-center lg:text-left">
              <span className="mx-auto inline-flex max-w-full rounded-full border border-zinc-200 px-4 py-2 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-600 lg:mx-0">Pintura e acabamentos em BH</span>
              <h1 className="hero-title mx-auto mt-5 max-w-3xl text-4xl font-light leading-tight tracking-normal text-zinc-950 md:text-6xl md:leading-tight lg:mx-0 lg:text-7xl">{settings.heroTitle}</h1>
              <p className="mx-auto mt-5 max-w-2xl text-lg font-light leading-7 text-zinc-600 md:leading-8 lg:mx-0">{settings.heroSubtitle}</p>
            </motion.div>
            <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, delay: 0.1 }} className="relative">
              <div className="paint-image-frame paint-image-frame--hero rounded-[28px]"><img src={settings.heroImage} alt="Ambiente pintado pela PintarBH" width="1200" height="900" fetchPriority="high" decoding="async" className="aspect-[4/3] w-full max-w-full rounded-[27px] object-cover md:aspect-[5/4]" /></div>
            </motion.div>
          </div>
        </section>

        {services.length > 0 && (
        <section id="servicos" className="relative overflow-hidden py-14 md:py-20 scroll-mt-24">
          <PaintDecorations roller className="paint-decor-bottom-left" />
          <div className="mx-auto max-w-7xl px-5 md:px-8 lg:px-12">
            <motion.div {...fadeUp} className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">Serviços</p>
                <h2 className="mt-4 text-3xl font-light md:text-5xl">Soluções completas para transformar ambientes.</h2>
              </div>
              <a href="#visita" className="button-secondary w-full sm:w-fit"><ArrowRight className="h-5 w-5" /> Solicitar visita</a>
            </motion.div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3 lg:gap-8">
              {services.map((service, index) => (
                <motion.article {...fadeUp} transition={{ duration: 0.55, delay: index * 0.06, ease: 'easeOut' }} key={service.id} className="overflow-hidden rounded-2xl bg-white transition hover:-translate-y-1 hover:shadow-soft">
                  <div className="paint-image-frame paint-image-frame--card aspect-[4/3]"><img src={service.image} alt={service.title} loading="lazy" decoding="async" className="h-full w-full rounded-[16px] object-cover" /></div>
                  <div className="p-6"><Paintbrush className="mb-4 h-6 w-6 text-zinc-500" /><h3 className="text-xl font-semibold">{service.title}</h3><p className="mt-3 text-sm leading-6 text-zinc-600">{service.description}</p></div>
                </motion.article>
              ))}
            </div>
          </div>
        </section>
        )}

        {settings.adviceVideoEnabled && adviceVideoEmbed && (
          <section id="orientacoes" className="relative overflow-hidden border-y border-zinc-100 bg-zinc-50 py-14 md:py-20 scroll-mt-24">
            <div className="mx-auto max-w-5xl px-5 md:px-8 lg:px-12">
              <motion.div {...fadeUp} className="mx-auto max-w-3xl text-center">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">Antes do dia da pintura</p>
                <h2 className="mt-4 text-3xl font-light md:text-5xl">{settings.adviceVideoTitle}</h2>
                <p className="mt-4 text-sm leading-7 text-zinc-600 md:text-base">{settings.adviceVideoSubtitle}</p>
              </motion.div>
              <motion.div {...fadeUp} className="mt-8">
                <ClientAdviceVideo embed={adviceVideoEmbed} title={settings.adviceVideoTitle} />
              </motion.div>
            </div>
          </section>
        )}

        <section id="pre-orcamento" className="relative overflow-hidden border-y border-zinc-100 bg-zinc-50 py-14 md:py-20 scroll-mt-24">
          <div className="mx-auto max-w-7xl px-5 md:px-8 lg:px-12">
            <motion.div {...fadeUp} className="mb-8 max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">Orçamento</p>
              <h2 className="mt-4 text-3xl font-light md:text-5xl">Vamos começar pelo seu projeto.</h2>
              <p className="mt-4 text-sm leading-7 text-zinc-600">Faça um pré-orçamento rápido com algumas informações. Depois, você seguirá para a página de conclusão, onde poderá detalhar o serviço e enviar fotos.</p>
            </motion.div>
            <PreQuoteForm services={services} />
          </div>
        </section>

        {settings.playlistEnabled && (
          <section className="relative overflow-hidden bg-gradient-to-b from-white to-zinc-50 py-20">
            <div className="mx-auto max-w-7xl px-6 lg:px-8">
              <div className="mb-12 text-center">
                <span className="inline-flex rounded-full border border-zinc-200 bg-white px-5 py-2 text-sm font-semibold uppercase tracking-[0.25em] text-zinc-600 shadow-sm">Playlist Oficial</span>
                <h2 className="mt-6 text-4xl font-bold tracking-tight text-zinc-900 md:text-5xl">{settings.playlistTitle || 'Playlist Oficial'}<br />{settings.playlistSubtitle || 'O ritmo da PintarBH'}</h2>
                <p className="mx-auto mt-5 max-w-3xl text-lg leading-8 text-zinc-600">{settings.playlistDescription || 'Ouça nossa playlist enquanto conhece nossos projetos.'}</p>
              </div>
              <div className="grid items-center gap-10 lg:grid-cols-2">
                <div className="space-y-8">
                  <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-xl">
                    <div className="mb-6 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1DB954]">
                          <svg viewBox="0 0 168 168" className="h-8 w-8 fill-white" aria-hidden="true"><path d="M84 0a84 84 0 100 168 84 84 0 000-168zm38.5 121.4a5.2 5.2 0 01-7.2 1.7c-19.7-12-44.6-14.7-74-8a5.2 5.2 0 11-2.3-10.2c32.2-7.2 59.8-4.1 81.7 9.2a5.2 5.2 0 011.8 7.3zm10.3-22.8a6.5 6.5 0 01-8.9 2.1c-22.5-13.8-56.8-17.8-83.4-9.7a6.5 6.5 0 11-3.8-12.4c30.7-9.4 68.8-4.8 94 10.7a6.5 6.5 0 012.1 9.3zm.9-23.7C107.6 59.7 64.8 58 39.4 65.8a7.8 7.8 0 11-4.5-15c29.3-8.8 77.8-7.1 107 10.6a7.8 7.8 0 11-8.2 13.5z"/></svg>
                        </div>
                        <div><h3 className="text-2xl font-bold">{settings.playlistTitle || 'Playlist Oficial'}</h3><p className="text-zinc-500">{settings.playlistSubtitle || 'O ritmo da PintarBH'}</p></div>
                      </div>
                      {playlistLink && <a href={playlistLink} target="_blank" rel="noopener noreferrer" className="hidden rounded-full border border-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-950 hover:text-zinc-950 sm:inline-flex">{settings.playlistButtonText || 'Ouvir no Spotify'}</a>}
                    </div>
                    <ul className="space-y-4 text-zinc-600"><li>Ambiente agradável durante o trabalho.</li><li>Clássicos, pop, rock e MPB.</li><li>Atualizada constantemente.</li><li>Ouça enquanto conhece nossos projetos.</li></ul>
                  </div>
                </div>
                {playlistLink ? (
                  <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white p-3 shadow-2xl">
                    <iframe title={settings.playlistTitle || 'Playlist oficial da PintarBH'} style={{ borderRadius: '20px' }} src={playlistLink.includes('/embed/') ? playlistLink : playlistLink.replace('open.spotify.com/playlist/','open.spotify.com/embed/playlist/').split('?')[0] + '?utm_source=generator'} width="100%" height="480" frameBorder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
                    <a href={playlistLink} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex w-full items-center justify-center rounded-full border border-zinc-200 px-5 py-3 text-sm font-semibold text-zinc-800 transition hover:border-zinc-950 hover:text-zinc-950 sm:hidden">{settings.playlistButtonText || 'Ouvir no Spotify'}</a>
                  </div>
                ) : (
                  <div className="rounded-3xl border border-dashed border-zinc-300 bg-white p-8 text-sm text-zinc-500">Configure o link da playlist no painel administrativo para exibi-la aqui.</div>
                )}
              </div>
            </div>
          </section>
        )}

        {projects.length > 0 && (
        <section id="portfolio" className="rainbow-arc relative overflow-hidden bg-zinc-50 py-14 md:py-20 scroll-mt-24">
          <PaintDecorations can canClassName="paint-decor-mid-right" />
          <PaintDecorations roller rollerClassName="paint-decor-mid-left" />
          <div className="mx-auto max-w-7xl px-5 md:px-8 lg:px-12">
            <motion.div {...fadeUp} className="flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">Portfólio</p><h2 className="mt-4 text-3xl font-light md:text-5xl">Projetos realizados pela PintarBH.</h2><p className="mt-4 max-w-2xl text-sm leading-7 text-zinc-600">Veja alguns trabalhos e conheça os detalhes de cada projeto.</p></div></motion.div>
            <div className="mt-8 grid gap-4 md:gap-6 lg:grid-cols-3 lg:gap-8">
              {projects.map((project) => (
                <motion.article {...fadeUp} key={project.id} className="overflow-hidden rounded-2xl bg-white shadow-sm"><div className="paint-image-frame paint-image-frame--card aspect-[4/3]"><img src={project.coverImage} alt={project.title} loading="lazy" decoding="async" className="h-full w-full rounded-[16px] object-cover" /></div><div className="p-6"><div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-zinc-500"><MapPin className="h-4 w-4" /> {project.location}</div><h3 className="mt-3 text-2xl font-semibold">{project.title}</h3><p className="mt-3 text-sm leading-6 text-zinc-600">{project.shortDescription}</p><Link to="/projeto/$slug" params={{ slug: project.slug }} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold">Ver detalhes <ArrowRight className="h-4 w-4" /></Link></div></motion.article>
              ))}
            </div>
          </div>
        </section>
        )}

        {settings?.galleryEnabled && galleryItems.length > 0 && (
          <section id="galeria" className="relative overflow-hidden border-y border-zinc-100 bg-zinc-50/60 py-14 md:py-20 scroll-mt-24">
            <div className="mx-auto max-w-7xl px-5 md:px-8 lg:px-12">
              <motion.div {...fadeUp} className="max-w-3xl">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">{settings.galleryEyebrow}</p>
                <h2 className="mt-4 text-3xl font-light md:text-5xl">{settings.galleryTitle}</h2>
                {settings.gallerySubtitle && <p className="mt-4 text-base leading-7 text-zinc-600">{settings.gallerySubtitle}</p>}
              </motion.div>

              <div className="mt-9 grid gap-6 md:grid-cols-2 lg:gap-8">
                {galleryItems.map((item, index) => (
                  <motion.article
                    {...fadeUp}
                    key={item.id}
                    className={`overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-zinc-100 ${galleryItems.length === 1 || index === 0 ? 'md:col-span-2' : ''}`}
                  >
                    <div className={`paint-image-frame paint-image-frame--card ${galleryItems.length === 1 || index === 0 ? 'aspect-[16/8]' : 'aspect-[4/3]'}`}>
                      {item.mediaUrl ? (
                        item.mediaType === 'video' ? (
                          <video
                            src={item.mediaUrl}
                            controls
                            playsInline
                            preload="metadata"
                            className="h-full w-full rounded-[16px] bg-zinc-950 object-cover"
                            aria-label={item.altText || item.title}
                          />
                        ) : (
                          <img
                            src={item.mediaUrl}
                            alt={item.altText || item.title}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full rounded-[16px] object-cover"
                          />
                        )
                      ) : (
                        <div className="grid h-full place-items-center rounded-[16px] bg-zinc-100 text-sm text-zinc-400">Mídia ainda não configurada</div>
                      )}
                    </div>

                    <div className="p-6 md:p-8">
                      {item.subtitle && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">{item.subtitle}</p>}
                      <h3 className="mt-2 text-2xl font-semibold">{item.title}</h3>
                      {item.description && <p className="mt-3 max-w-3xl text-sm leading-7 text-zinc-600">{item.description}</p>}
                      {item.buttonText && item.buttonLink && (
                        <a
                          href={item.buttonLink}
                          target={item.buttonLink.startsWith('http') ? '_blank' : undefined}
                          rel={item.buttonLink.startsWith('http') ? 'noopener noreferrer' : undefined}
                          className="button-secondary mt-5 inline-flex"
                        >
                          <ArrowRight className="h-4 w-4" /> {item.buttonText}
                        </a>
                      )}
                    </div>
                  </motion.article>
                ))}
              </div>
            </div>
          </section>
        )}

        {beforeAfterProjects.length > 0 && (
          <section id="antes-depois" className="relative overflow-hidden py-14 md:py-20 scroll-mt-24">
            <PaintDecorations roller className="paint-decor-top-right" />
            <div className="mx-auto max-w-7xl px-5 md:px-8 lg:px-12">
              <motion.div {...fadeUp} className="max-w-2xl">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">Antes e Depois</p>
                <h2 className="mt-4 text-3xl font-light md:text-5xl">A transformação em cada detalhe.</h2>
                <p className="mt-4 text-sm leading-7 text-zinc-600">Arraste a divisória para comparar o resultado de cada trabalho.</p>
              </motion.div>
              <div className="mt-8 grid gap-5 md:grid-cols-2">
                {beforeAfterProjects.map((project) => (
                  <BeforeAfter
                    key={project.id}
                    beforeImage={project.beforeImage!}
                    afterImage={project.afterImage!}
                    title={project.title}
                    description={project.beforeAfterDescription || project.shortDescription}
                  />
                ))}
              </div>
            </div>
          </section>
        )}

        <section id="visita" className="relative overflow-hidden border-y border-zinc-100 bg-zinc-50 py-14 md:py-20 scroll-mt-24">
          <div className="mx-auto max-w-7xl px-5 md:px-8 lg:px-12">
            <motion.div {...fadeUp} className="mb-8 max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">Solicitar visita</p>
              <h2 className="mt-4 text-3xl font-light md:text-5xl">Prefere que a gente conheça o local?</h2>
              <p className="mt-4 text-sm leading-7 text-zinc-600">Escolha uma data e período de preferência. A confirmação será feita diretamente pela equipe.</p>
            </motion.div>
            <VisitRequestForm services={services} whatsapp={settings.whatsapp} />
          </div>
        </section>

        {testimonials.length > 0 && (
        <section id="depoimentos" className="relative overflow-hidden py-14 md:py-20 scroll-mt-24">
          <PaintDecorations roller className="paint-decor-top-right" />
          <div className="mx-auto max-w-7xl px-5 md:px-8 lg:px-12">
            <motion.div {...fadeUp} className="max-w-2xl"><p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">Depoimentos</p><h2 className="mt-4 text-3xl font-light md:text-5xl">Clientes que confiaram no processo.</h2></motion.div>
            <div className="mt-8 grid gap-4 md:grid-cols-3 md:gap-6 lg:gap-8">
              {testimonials.map((testimonial) => <motion.article {...fadeUp} key={testimonial.id} className="rounded-2xl border border-zinc-200 p-6"><div className="flex gap-1 text-amber-400">{Array.from({ length: testimonial.rating }).map((_, index) => <Star key={index} className="h-4 w-4 fill-current" />)}</div><p className="mt-5 text-sm leading-7 text-zinc-600">“{testimonial.comment}”</p><p className="mt-5 font-semibold">{testimonial.name}</p><p className="text-sm text-zinc-500">{testimonial.city}</p></motion.article>)}
            </div>
          </div>
        </section>
        )}

        <section id="contato" className="bg-zinc-950 py-14 text-white md:py-20 scroll-mt-24">
          <div className="mx-auto max-w-7xl px-5 md:px-8 lg:px-12">
            <motion.div {...fadeUp}>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-400">Contato</p>
              <h2 className="mt-4 max-w-3xl text-3xl font-light md:text-5xl">Vamos planejar sua próxima pintura.</h2>
              <p className="mt-5 max-w-2xl text-base leading-7 text-zinc-300">Escolha a forma mais prática de falar com a PintarBH ou envie uma solicitação completa do seu projeto.</p>
            </motion.div>
            <div className="mt-9 grid gap-5 md:grid-cols-2 md:gap-6">
              <motion.div {...fadeUp} className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 md:p-8">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">Fale conosco</p>
                <h3 className="mt-3 text-2xl font-semibold">Contatos</h3>
                <div className="mt-6 grid gap-3 text-sm text-zinc-300">
                  {settings.whatsapp?.replace(/\D/g, '') && <a href={whatsappUrl(settings.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-2xl border border-white/10 px-4 py-3 transition hover:border-white/30 hover:text-white"><MessageCircle className="h-5 w-5 shrink-0" /> <span>WhatsApp{settings.phone ? `: ${settings.phone}` : ''}</span></a>}
                  {settings.email && <a href={`mailto:${settings.email}`} className="rounded-2xl border border-white/10 px-4 py-3 transition hover:border-white/30 hover:text-white">{settings.email}</a>}
                  {settings.address && <div className="rounded-2xl border border-white/10 px-4 py-3">{settings.address}</div>}
                </div>
              </motion.div>
              <motion.div {...fadeUp} className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 md:p-8">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">Orçamento</p>
                <h3 className="mt-3 text-2xl font-semibold">Solicite uma análise do seu projeto.</h3>
                <p className="mt-4 text-sm leading-7 text-zinc-300">Envie seus dados, detalhes do serviço e fotos. A solicitação fica organizada para a equipe analisar antes de preparar o orçamento.</p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <a href="#pre-orcamento" className="button-primary bg-white text-zinc-950 hover:bg-zinc-200"><ArrowRight className="h-5 w-5" /> Fazer pré-orçamento</a>
                  <a href="#visita" className="button-secondary border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"><ArrowRight className="h-5 w-5" /> Solicitar visita</a>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        <section id="equipe" className="relative overflow-hidden py-14 md:py-20 scroll-mt-24">
          <div className="mx-auto max-w-7xl px-5 md:px-8 lg:px-12">
            <motion.div {...fadeUp} className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">Nossa equipe</p>
              <h2 className="mt-4 text-3xl font-light md:text-5xl">Quem está por trás de cada pintura.</h2>
              <p className="mt-4 text-sm leading-7 text-zinc-600">Conheça as pessoas que fazem parte da equipe PintarBH e cuidam de cada etapa do trabalho.</p>
            </motion.div>
            {team.length > 0 ? (
              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {team.map((member) => (
                  <motion.article {...fadeUp} key={member.id} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-zinc-100">
                    <div className="paint-image-frame paint-image-frame--team aspect-square">
                      {member.photoUrl ? (
                        <img src={member.photoUrl} alt={member.name} loading="lazy" decoding="async" className="h-full w-full rounded-[16px] object-cover" />
                      ) : (
                        <div className="grid h-full w-full place-items-center rounded-[16px] bg-zinc-100 text-4xl font-semibold text-zinc-400">{member.name.slice(0, 1).toUpperCase() || 'P'}</div>
                      )}
                    </div>
                    <div className="p-5">
                      <h3 className="text-xl font-semibold">{member.name}</h3>
                      {member.role && <p className="mt-1 text-sm font-medium text-zinc-500">{member.role}</p>}
                      {member.description && <p className="mt-3 text-sm leading-6 text-zinc-600">{member.description}</p>}
                      <div className="mt-4 flex flex-wrap gap-2">
                        {member.phone && <a href={whatsappUrl(member.phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${member.name}`} className="whatsapp-button inline-flex h-10 w-10 items-center justify-center rounded-full border transition hover:-translate-y-0.5" title="WhatsApp"><MessageCircle className="h-5 w-5" /></a>}
                        {member.instagramUrl && <a href={member.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label={`Instagram de ${member.name}`} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#ca9fdb] bg-[#ca9fdb] text-zinc-950 transition hover:-translate-y-0.5 hover:bg-[#fdbed6] hover:border-[#fdbed6]" title="Instagram"><Instagram className="h-5 w-5" /></a>}
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            ) : (
              <p className="mt-8 rounded-2xl border border-dashed border-zinc-200 bg-zinc-50 p-6 text-sm leading-6 text-zinc-500">Nossa equipe está sendo atualizada. Em breve, você poderá conhecer os colaboradores da PintarBH.</p>
            )}
          </div>
        </section>
        {settings?.partnersEnabled && settings.partners.length > 0 && (
          <section id="parceiros" className="relative overflow-hidden bg-zinc-50/60 py-14 md:py-20 scroll-mt-24">
            <div className="mx-auto max-w-7xl px-5 md:px-8 lg:px-12">
              <motion.div {...fadeUp} className="max-w-3xl">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">{settings.partnersEyebrow}</p>
                <h2 className="mt-4 text-3xl font-light md:text-5xl">{settings.partnersTitle}</h2>
                {settings.partnersSubtitle && <p className="mt-4 text-sm leading-7 text-zinc-600">{settings.partnersSubtitle}</p>}
              </motion.div>
              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[...settings.partners].sort((a, b) => a.sortOrder - b.sortOrder).map((partner) => (
                  <motion.article {...fadeUp} key={partner.id} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-zinc-100">
                    <div className="paint-image-frame paint-image-frame--card aspect-[4/3]">
                      {partner.photoUrl ? <img src={partner.photoUrl} alt={partner.name} loading="lazy" decoding="async" className="h-full w-full rounded-[16px] object-cover" /> : <div className="grid h-full place-items-center rounded-[16px] bg-zinc-100 text-4xl font-semibold text-zinc-400">{partner.name.slice(0, 1).toUpperCase() || 'P'}</div>}
                    </div>
                    <div className="p-6">
                      {partner.category && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">{partner.category}</p>}
                      <h3 className="mt-2 text-2xl font-semibold">{partner.name}</h3>
                      {partner.description && <p className="mt-3 text-sm leading-6 text-zinc-600">{partner.description}</p>}
                      {partner.productsText && <div className="mt-4 rounded-2xl bg-zinc-50 p-4"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">Produtos e serviços</p><p className="mt-2 whitespace-pre-line text-sm leading-6 text-zinc-700">{partner.productsText}</p></div>}
                      {partner.productPhotos.length > 0 && <div className="mt-4 grid grid-cols-3 gap-2">{partner.productPhotos.map((photo) => <img key={photo} src={photo} alt="" loading="lazy" className="aspect-square w-full rounded-xl object-cover" />)}</div>}
                      <div className="mt-5 flex flex-wrap gap-2">
                        {partner.phone && <a href={whatsappUrl(partner.phone)} target="_blank" rel="noopener noreferrer" className="whatsapp-button inline-flex h-10 w-10 items-center justify-center rounded-full border" aria-label={`WhatsApp de ${partner.name}`} title="WhatsApp"><MessageCircle className="h-5 w-5" /></a>}
                        {partner.instagramUrl && <a href={partner.instagramUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#ca9fdb] bg-[#ca9fdb] text-zinc-950 transition hover:-translate-y-0.5 hover:bg-[#fdbed6]" aria-label={`Instagram de ${partner.name}`} title="Instagram"><Instagram className="h-5 w-5" /></a>}
                        {partner.websiteUrl && <a href={partner.websiteUrl} target="_blank" rel="noopener noreferrer" className="button-secondary h-10 px-4">Visitar site</a>}
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            </div>
          </section>
        )}

        {settings?.endingEnabled && (
          <section className="relative overflow-hidden py-14 md:py-20">
            <div className="mx-auto max-w-4xl px-5 text-center md:px-8">
              {settings.endingImage && <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl bg-zinc-100 shadow-sm ring-1 ring-zinc-100"><img src={settings.endingImage} alt={settings.endingTitle} loading="lazy" decoding="async" className="max-h-[520px] w-full object-cover" /></div>}
              <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">Fim da obra</p>
              <h2 className="mt-3 text-4xl font-semibold md:text-6xl">{settings.endingTitle}</h2>
              {settings.endingText && <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-zinc-600">{settings.endingText}</p>}
            </div>
          </section>
        )}

      </main>
      <Footer settings={settings} />
    </div>
  );
}
