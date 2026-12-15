import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BarChart3, BriefcaseBusiness, CalendarDays, FileText, Globe2, LayoutDashboard, LogOut, MessageCircle, MessageSquare, Plus, Save, Search, Settings, ShieldCheck, Star, Trash2, Users } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import type React from 'react';
import { ImageUpload } from '../components/ImageUpload';
import { VideoUpload } from '../components/VideoUpload';
import { Logo } from '../components/Logo';
import { isAuthenticated, login, logout } from '../services/authService';
import { deleteContact, getContacts, getProjects, getServices, getSettings, getTestimonials, getTeamMembers, getVisits, saveProjects, saveServices, saveSettings, saveTeamMembers, saveTestimonials, updateVisitStatus } from '../services/contentService';
import { deleteQuote, generateFinalQuote, getQuoteFileUrl, getQuoteImageUrl, getQuotes, updateQuote } from '../services/quoteService';
import { slugify, visitWhatsappMessage, whatsappUrl } from '../lib/utils';
import type { GalleryItem, Partner, Project, Quote, Service, SiteSettings, TeamMember, Testimonial, VisitStatus } from '../types';

type Tab = 'dashboard' | 'settings' | 'services' | 'projects' | 'testimonials' | 'team' | 'contacts' | 'quotes' | 'visits' | 'seo';

const nav: { id: Tab; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Visão geral' },
  { id: 'settings', label: 'Configurações gerais', icon: Settings, group: 'Institucional' },
  { id: 'seo', label: 'SEO', icon: Search, group: 'Institucional' },
  { id: 'services', label: 'Serviços', icon: BriefcaseBusiness, group: 'Conteúdo do site' },
  { id: 'projects', label: 'Projetos', icon: FileText, group: 'Conteúdo do site' },
  { id: 'testimonials', label: 'Depoimentos', icon: Star, group: 'Conteúdo do site' },
  { id: 'team', label: 'Equipe', icon: Users, group: 'Conteúdo do site' },
  { id: 'quotes', label: 'Orçamentos', icon: FileText, group: 'Atendimento' },
  { id: 'visits', label: 'Visitas', icon: CalendarDays, group: 'Atendimento' },
  { id: 'contacts', label: 'Contatos', icon: MessageSquare, group: 'Atendimento' },
];

export function AdminPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;

    void isAuthenticated().then((value) => {
      if (mounted) setAuthenticated(value);
    });

    return () => {
      mounted = false;
    };
  }, []);

  if (authenticated === null) {
    return <div className="grid min-h-screen place-items-center text-sm text-zinc-500">Verificando acesso...</div>;
  }

  if (!authenticated) return <Login onLogged={() => setAuthenticated(true)} />;
  return <AdminShell onLogout={() => setAuthenticated(false)} />;
}

function Login({ onLogged }: { onLogged: () => void }) {
  const [error, setError] = useState('');
  const settingsQuery = useQuery({ queryKey: ['settings'], queryFn: getSettings, staleTime: 0, refetchOnWindowFocus: true });
  const settings = settingsQuery.data;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const ok = await login(String(form.get('email')), String(form.get('password')));
    if (ok) onLogged();
    else setError('Usuário ou senha inválidos.');
  }

  return (
    <main className="grid min-h-screen place-items-center bg-zinc-50 px-5">
      <form onSubmit={handleSubmit} className="w-full max-w-md rounded-2xl bg-white p-8 shadow-soft">
        <a href="/" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-zinc-600 transition hover:text-zinc-950"><ArrowLeft className="h-4 w-4" /> Voltar ao site</a>
        {settings ? <Logo logoUrl={settings.logoUrl} companyName={settings.companyName} /> : <div className="h-10 w-44 animate-pulse rounded-xl bg-zinc-100" />}
        <div className="mt-8 flex items-center gap-2 rounded-lg bg-zinc-50 p-3 text-sm text-zinc-600">
          <ShieldCheck className="h-5 w-5" /> Acesso administrativo protegido.
        </div>
        <input className="field mt-6" name="email" type="email" placeholder="E-mail" autoComplete="email" required />
        <input className="field mt-4" name="password" type="password" placeholder="Senha" autoComplete="current-password" required />
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <button className="button-primary mt-6 w-full">Entrar</button>
      </form>
    </main>
  );
}

function AdminShell({ onLogout }: { onLogout: () => void }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('dashboard');
  const settingsQuery = useQuery({ queryKey: ['settings'], queryFn: getSettings, staleTime: 0, refetchOnWindowFocus: true });
  const servicesQuery = useQuery({ queryKey: ['services'], queryFn: getServices, staleTime: 0, refetchOnWindowFocus: true });
  const projectsQuery = useQuery({ queryKey: ['projects'], queryFn: getProjects, staleTime: 0, refetchOnWindowFocus: true });
  const testimonialsQuery = useQuery({ queryKey: ['testimonials'], queryFn: getTestimonials, staleTime: 0, refetchOnWindowFocus: true });
  const teamQuery = useQuery({ queryKey: ['team'], queryFn: getTeamMembers, staleTime: 0, refetchOnWindowFocus: true });
  const contactsQuery = useQuery({ queryKey: ['contacts'], queryFn: getContacts, staleTime: 0, refetchOnWindowFocus: true });
  const quotesQuery = useQuery({ queryKey: ['quotes'], queryFn: getQuotes, staleTime: 0, refetchOnWindowFocus: true });
  const visitsQuery = useQuery({ queryKey: ['visits'], queryFn: getVisits, staleTime: 0, refetchOnWindowFocus: true });

  useEffect(() => {
    if (tab === 'contacts') void queryClient.invalidateQueries({ queryKey: ['contacts'] });
    if (tab === 'quotes') void queryClient.invalidateQueries({ queryKey: ['quotes'] });
    if (tab === 'visits') void queryClient.invalidateQueries({ queryKey: ['visits'] });
  }, [queryClient, tab]);

  const settings = settingsQuery.data;
  const services = servicesQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const testimonials = testimonialsQuery.data ?? [];
  const team = teamQuery.data ?? [];
  const contacts = contactsQuery.data ?? [];
  const quotes = quotesQuery.data ?? [];
  const visits = visitsQuery.data ?? [];

  function invalidate() {
    void queryClient.invalidateQueries();
  }

  if (!settings) return <div className="grid min-h-screen place-items-center text-sm text-zinc-500">Carregando admin...</div>;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 lg:grid lg:grid-cols-[280px_1fr]">
      <aside className="border-r border-zinc-200 bg-white p-5">
        <Logo logoUrl={settings.logoUrl} companyName={settings.companyName} />
        <nav className="mt-8 grid gap-2">
          {nav.map((item, index) => {
            const Icon = item.icon;
            const showGroup = index === 0 || nav[index - 1].group !== item.group;
            return (
              <div key={item.id}>
                {showGroup && <p className={`${index === 0 ? '' : 'mt-5'} mb-2 px-4 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400`}>{item.group}</p>}
                <button onClick={() => setTab(item.id)} className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-medium transition ${tab === item.id ? 'bg-zinc-950 text-white' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'}`}>
                  <Icon className="h-5 w-5" /> {item.label}
                </button>
              </div>
            );
          })}
        </nav>
        <button
          className="mt-8 flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-zinc-600 hover:bg-zinc-100"
          onClick={() => {
            void logout();
            onLogout();
          }}
        >
          <LogOut className="h-5 w-5" /> Sair
        </button>
      </aside>
      <main className="p-5 lg:p-8">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">Painel administrativo</p>
            <h1 className="mt-2 text-3xl font-light">{nav.find((item) => item.id === tab)?.label}</h1>
          </div>
          <a className="button-secondary" href="/" target="_blank" rel="noreferrer">
            <Globe2 className="h-5 w-5" /> Ver site
          </a>
        </div>

        {tab === 'dashboard' && <Dashboard services={services.length} projects={projects.length} testimonials={testimonials.length} team={team.length} contacts={contacts.length} quotes={quotes.length} visits={visits.length} />}
        {tab === 'settings' && <SettingsEditor settings={settings} onSaved={invalidate} />}
        {tab === 'services' && <ServicesEditor services={services} onSaved={invalidate} />}
        {tab === 'projects' && <ProjectsEditor projects={projects} onSaved={invalidate} />}
        {tab === 'testimonials' && <TestimonialsEditor testimonials={testimonials} onSaved={invalidate} />}
        {tab === 'team' && <TeamEditor members={team} onSaved={invalidate} />}
        {tab === 'contacts' && <ContactsView contacts={contacts} />}
        {tab === 'quotes' && <QuotesView quotes={quotes} onRefresh={() => void queryClient.invalidateQueries({ queryKey: ['quotes'] })} />}
        {tab === 'visits' && <VisitsView visits={visits} onRefresh={() => void queryClient.invalidateQueries({ queryKey: ['visits'] })} settingsWhatsapp={settings.whatsapp} />}
        {tab === 'seo' && <SeoEditor settings={settings} onSaved={invalidate} />}
      </main>
    </div>
  );
}

function Dashboard({ services, projects, testimonials, team, contacts, quotes, visits }: { services: number; projects: number; testimonials: number; team: number; contacts: number; quotes: number; visits: number }) {
  const items = [
    ['Serviços', services, BriefcaseBusiness],
    ['Projetos', projects, FileText],
    ['Depoimentos', testimonials, Star],
    ['Equipe', team, Users],
    ['Contatos', contacts, MessageSquare],
    ['Orçamentos', quotes, FileText],
    ['Visitas', visits, CalendarDays],
  ] as const;
  return (
    <div className="grid gap-5 md:grid-cols-4">
      {items.map(([label, value, Icon]) => (
        <div key={label} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
          <Icon className="h-6 w-6 text-zinc-500" />
          <p className="mt-6 text-3xl font-semibold">{value}</p>
          <p className="text-sm text-zinc-500">{label}</p>
        </div>
      ))}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200 md:col-span-4">
        <BarChart3 className="h-6 w-6 text-zinc-500" />
        <h2 className="mt-4 text-xl font-semibold">Estrutura preparada</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600">
          O acesso administrativo usa a sessão do Supabase Auth quando o Supabase está configurado, com fallback local apenas em ambiente sem Supabase.
        </p>
      </div>
    </div>
  );
}

function SettingsEditor({ settings, onSaved }: { settings: SiteSettings; onSaved: () => void }) {
  const [draft, setDraft] = useState(settings);
  const mutation = useMutation({ mutationFn: saveSettings, onSuccess: onSaved });
  const fixedDraft = { ...draft, companyName: 'PintarBH' };
  return (
    <PanelForm onSubmit={() => mutation.mutate(fixedDraft)} pending={mutation.isPending}>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="block"><span className="mb-2 block text-sm font-medium text-zinc-700">Nome da empresa</span><input className="field bg-zinc-100" value="PintarBH" readOnly /></label>
        <Text label="Telefone" value={draft.phone} onChange={(phone) => setDraft({ ...draft, phone })} />
        <Text label="WhatsApp" value={draft.whatsapp} onChange={(whatsapp) => setDraft({ ...draft, whatsapp })} />
        <Text label="E-mail" value={draft.email} onChange={(email) => setDraft({ ...draft, email })} />
        <Text label="Endereço" value={draft.address} onChange={(address) => setDraft({ ...draft, address })} />
        <Text label="Instagram" value={draft.instagram} onChange={(instagram) => setDraft({ ...draft, instagram })} />
        <Text label="Facebook" value={draft.facebook} onChange={(facebook) => setDraft({ ...draft, facebook })} />
        <Text label="Favicon" value={draft.faviconUrl} onChange={(faviconUrl) => setDraft({ ...draft, faviconUrl })} />
      </div>
      <ImageUpload label="Logo" value={draft.logoUrl} onChange={(logoUrl) => setDraft({ ...draft, logoUrl })} cropAspect={1} cropHint="Corte quadrado recomendado. Arraste e use o zoom antes de aplicar." />
      <ImageUpload label="Banner principal" value={draft.heroImage} onChange={(heroImage) => setDraft({ ...draft, heroImage })} cropAspect={4 / 3} cropHint="Corte 4:3 recomendado para o banner principal. Arraste e ajuste o zoom." />
      <Text label="Título do banner" value={draft.heroTitle} onChange={(heroTitle) => setDraft({ ...draft, heroTitle })} />
      <Area label="Subtítulo do banner" value={draft.heroSubtitle} onChange={(heroSubtitle) => setDraft({ ...draft, heroSubtitle })} />
      <section className="grid gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
        <div>
          <h2 className="text-xl font-semibold">Vídeo de orientações</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-500">Adicione um vídeo do pintor com orientações para o cliente antes da visita ou da pintura.</p>
        </div>
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={draft.adviceVideoEnabled} onChange={(event) => setDraft({ ...draft, adviceVideoEnabled: event.target.checked })} />
          Exibir vídeo na página inicial
        </label>
        <div className="grid gap-5 md:grid-cols-2">
          <Text label="Título da seção" value={draft.adviceVideoTitle} onChange={(adviceVideoTitle) => setDraft({ ...draft, adviceVideoTitle })} />
          <Text label="Subtítulo" value={draft.adviceVideoSubtitle} onChange={(adviceVideoSubtitle) => setDraft({ ...draft, adviceVideoSubtitle })} />
        </div>
        <VideoUpload label="Vídeo para os clientes" value={draft.adviceVideoUrl} onChange={(adviceVideoUrl) => setDraft({ ...draft, adviceVideoUrl })} />
        <p className="text-xs leading-5 text-zinc-500">Escolha o vídeo diretamente do celular ou computador. Aceita MP4, WebM e MOV. O vídeo será armazenado no Supabase e exibido automaticamente na página inicial quando esta seção estiver ativada.</p>
      </section>

      <section className="grid gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
        <div>
          <h2 className="text-xl font-semibold">Galeria da página inicial</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-500">Monte uma apresentação completa de um trabalho. Você pode criar quantos itens quiser e misturar fotos e vídeos. Tudo aqui é editável.</p>
        </div>
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={draft.galleryEnabled} onChange={(event) => setDraft({ ...draft, galleryEnabled: event.target.checked })} />
          Exibir galeria na página inicial
        </label>
        <div className="grid gap-5 md:grid-cols-2">
          <Text label="Chamada pequena" value={draft.galleryEyebrow} onChange={(galleryEyebrow) => setDraft({ ...draft, galleryEyebrow })} />
          <Text label="Título da galeria" value={draft.galleryTitle} onChange={(galleryTitle) => setDraft({ ...draft, galleryTitle })} />
        </div>
        <Area label="Texto de apresentação" value={draft.gallerySubtitle} onChange={(gallerySubtitle) => setDraft({ ...draft, gallerySubtitle })} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">Itens da galeria</h3>
            <p className="text-xs text-zinc-500">Adicione, edite, reordene pelo campo de posição ou apague itens.</p>
          </div>
          <button
            type="button"
            className="button-secondary"
            onClick={() => {
              const item: GalleryItem = {
                id: crypto.randomUUID(),
                title: 'Novo momento',
                subtitle: '',
                description: '',
                mediaType: 'image',
                mediaUrl: '',
                buttonText: '',
                buttonLink: '',
                altText: '',
                sortOrder: draft.galleryItems.length,
              };
              setDraft({ ...draft, galleryItems: [...draft.galleryItems, item] });
            }}
          >
            <Plus className="h-4 w-4" /> Adicionar item
          </button>
        </div>
        <div className="grid gap-5">
          {draft.galleryItems.map((item, index) => (
            <div key={item.id} className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">Item {index + 1}</p>
                  <p className="mt-1 font-semibold">{item.title || 'Sem título'}</p>
                </div>
                <button
                  type="button"
                  className="grid h-9 w-9 place-items-center rounded-full border border-red-200 text-red-600 hover:bg-red-50"
                  title="Apagar item"
                  onClick={() => setDraft({ ...draft, galleryItems: draft.galleryItems.filter((galleryItem) => galleryItem.id !== item.id) })}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <Text label="Título do item" value={item.title} onChange={(title) => setDraft({ ...draft, galleryItems: update(draft.galleryItems, index, { ...item, title }) })} />
                <Text label="Título menor / etiqueta" value={item.subtitle} onChange={(subtitle) => setDraft({ ...draft, galleryItems: update(draft.galleryItems, index, { ...item, subtitle }) })} />
              </div>
              <Area label="Descrição" value={item.description} onChange={(description) => setDraft({ ...draft, galleryItems: update(draft.galleryItems, index, { ...item, description }) })} />

              <div className="grid gap-5 md:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-zinc-700">Tipo de mídia</span>
                  <select className="field" value={item.mediaType} onChange={(event) => setDraft({ ...draft, galleryItems: update(draft.galleryItems, index, { ...item, mediaType: event.target.value as GalleryItem['mediaType'], mediaUrl: '' }) })}>
                    <option value="image">Foto</option>
                    <option value="video">Vídeo</option>
                  </select>
                </label>
                <Text label="Texto alternativo da mídia" value={item.altText} onChange={(altText) => setDraft({ ...draft, galleryItems: update(draft.galleryItems, index, { ...item, altText }) })} />
              </div>

              {item.mediaType === 'image' ? (
                <ImageUpload label="Foto do item" value={item.mediaUrl} onChange={(mediaUrl) => setDraft({ ...draft, galleryItems: update(draft.galleryItems, index, { ...item, mediaUrl }) })} cropAspect={4 / 3} cropHint="Use uma foto do trabalho. O corte 4:3 mantém o padrão visual da galeria." />
              ) : (
                <VideoUpload label="Vídeo do item" value={item.mediaUrl} onChange={(mediaUrl) => setDraft({ ...draft, galleryItems: update(draft.galleryItems, index, { ...item, mediaUrl }) })} />
              )}

              <div className="mt-5 grid gap-5 md:grid-cols-3">
                <Text label="Texto do botão (opcional)" value={item.buttonText} onChange={(buttonText) => setDraft({ ...draft, galleryItems: update(draft.galleryItems, index, { ...item, buttonText }) })} />
                <Text label="Link do botão (opcional)" value={item.buttonLink} onChange={(buttonLink) => setDraft({ ...draft, galleryItems: update(draft.galleryItems, index, { ...item, buttonLink }) })} />
                <Text label="Posição" type="number" value={String(item.sortOrder)} onChange={(sortOrder) => setDraft({ ...draft, galleryItems: update(draft.galleryItems, index, { ...item, sortOrder: Number(sortOrder) || 0 }) })} />
              </div>
            </div>
          ))}
          {!draft.galleryItems.length && <div className="rounded-2xl border border-dashed border-zinc-300 p-6 text-sm text-zinc-500">Nenhum item ainda. Clique em “Adicionar item” para montar a galeria.</div>}
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
        <div>
          <h2 className="text-xl font-semibold">Parceiros PintarBH</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-500">Cadastre parceiros, marcas e fornecedores que você quer apresentar no site. Cada parceiro pode ter foto, produtos e redes sociais.</p>
        </div>
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={draft.partnersEnabled} onChange={(event) => setDraft({ ...draft, partnersEnabled: event.target.checked })} />
          Exibir parceiros na página inicial
        </label>
        <div className="grid gap-5 md:grid-cols-2">
          <Text label="Chamada pequena" value={draft.partnersEyebrow} onChange={(partnersEyebrow) => setDraft({ ...draft, partnersEyebrow })} />
          <Text label="Título da seção" value={draft.partnersTitle} onChange={(partnersTitle) => setDraft({ ...draft, partnersTitle })} />
        </div>
        <Area label="Texto de apresentação" value={draft.partnersSubtitle} onChange={(partnersSubtitle) => setDraft({ ...draft, partnersSubtitle })} />
        <div className="flex justify-between gap-3">
          <p className="font-semibold">Parceiros cadastrados</p>
          <button type="button" className="button-secondary" onClick={() => {
            const partner: Partner = { id: crypto.randomUUID(), name: 'Novo parceiro', category: '', description: '', photoUrl: '', productPhotos: [], productsText: '', phone: '', instagramUrl: '', websiteUrl: '', sortOrder: draft.partners.length };
            setDraft({ ...draft, partners: [...draft.partners, partner] });
          }}><Plus className="h-4 w-4" /> Adicionar parceiro</button>
        </div>
        <div className="grid gap-5">
          {draft.partners.map((partner, index) => (
            <div key={partner.id} className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">Parceiro {index + 1}</p><p className="mt-1 font-semibold">{partner.name || 'Sem nome'}</p></div>
                <button type="button" className="grid h-9 w-9 place-items-center rounded-full border border-red-200 text-red-600 hover:bg-red-50" title="Apagar parceiro" onClick={() => setDraft({ ...draft, partners: draft.partners.filter((item) => item.id !== partner.id) })}><Trash2 className="h-4 w-4" /></button>
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <Text label="Nome" value={partner.name} onChange={(name) => setDraft({ ...draft, partners: update(draft.partners, index, { ...partner, name }) })} />
                <Text label="Categoria / segmento" value={partner.category} onChange={(category) => setDraft({ ...draft, partners: update(draft.partners, index, { ...partner, category }) })} />
                <Text label="WhatsApp / telefone" value={partner.phone} onChange={(phone) => setDraft({ ...draft, partners: update(draft.partners, index, { ...partner, phone }) })} />
                <Text label="Instagram" value={partner.instagramUrl} onChange={(instagramUrl) => setDraft({ ...draft, partners: update(draft.partners, index, { ...partner, instagramUrl })})} placeholder="https://instagram.com/..." />
                <Text label="Site / catálogo" value={partner.websiteUrl} onChange={(websiteUrl) => setDraft({ ...draft, partners: update(draft.partners, index, { ...partner, websiteUrl })})} placeholder="https://..." />
                <Text label="Posição" type="number" value={String(partner.sortOrder)} onChange={(sortOrder) => setDraft({ ...draft, partners: update(draft.partners, index, { ...partner, sortOrder: Number(sortOrder) || 0 }) })} />
              </div>
              <ImageUpload label="Foto / logo do parceiro" value={partner.photoUrl} onChange={(photoUrl) => setDraft({ ...draft, partners: update(draft.partners, index, { ...partner, photoUrl }) })} cropAspect={4 / 3} />
              <Area label="Sobre o parceiro" value={partner.description} onChange={(description) => setDraft({ ...draft, partners: update(draft.partners, index, { ...partner, description }) })} />
              <Area label="Produtos / serviços que oferece" value={partner.productsText} onChange={(productsText) => setDraft({ ...draft, partners: update(draft.partners, index, { ...partner, productsText }) })} />
              <ImageUpload label="Fotos dos produtos" multiple values={partner.productPhotos} onChangeMany={(productPhotos) => setDraft({ ...draft, partners: update(draft.partners, index, { ...partner, productPhotos }) })} cropHint="Você pode adicionar várias fotos dos produtos ou serviços do parceiro." />
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
        <div>
          <h2 className="text-xl font-semibold">Encerramento da página</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-500">Crie um encerramento descontraído no final do site. Você pode usar o meme “Já acabou, Jéssica?” ou outra imagem.</p>
        </div>
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={draft.endingEnabled} onChange={(event) => setDraft({ ...draft, endingEnabled: event.target.checked })} />
          Exibir encerramento no final do site
        </label>
        <Text label="Título" value={draft.endingTitle} onChange={(endingTitle) => setDraft({ ...draft, endingTitle })} />
        <Area label="Texto" value={draft.endingText} onChange={(endingText) => setDraft({ ...draft, endingText })} />
        <ImageUpload label="Imagem / meme" value={draft.endingImage} onChange={(endingImage) => setDraft({ ...draft, endingImage })} cropHint="Você pode colocar uma imagem do meme “Já acabou, Jéssica?” ou outra imagem de encerramento." />
      </section>

      <section className="grid gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
        <div>
          <h2 className="text-xl font-semibold">Playlist</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-500">Controle a exibição e o conteúdo da playlist diretamente pelo painel.</p>
        </div>
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={draft.playlistEnabled} onChange={(event) => setDraft({ ...draft, playlistEnabled: event.target.checked })} />
          Exibir playlist na página inicial
        </label>
        <div className="grid gap-5 md:grid-cols-2">
          <Text label="Título" value={draft.playlistTitle} onChange={(playlistTitle) => setDraft({ ...draft, playlistTitle })} />
          <Text label="Subtítulo" value={draft.playlistSubtitle} onChange={(playlistSubtitle) => setDraft({ ...draft, playlistSubtitle })} />
          <Text label="Texto do botão" value={draft.playlistButtonText} onChange={(playlistButtonText) => setDraft({ ...draft, playlistButtonText })} />
          <Text label="Link da playlist" value={draft.playlistButtonLink} onChange={(playlistButtonLink) => setDraft({ ...draft, playlistButtonLink })} type="url" />
        </div>
        <Area label="Descrição" value={draft.playlistDescription} onChange={(playlistDescription) => setDraft({ ...draft, playlistDescription })} />
      </section>

      <section className="grid gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
        <div>
          <h2 className="text-xl font-semibold">Sobre a empresa</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-500">
            Configure a foto, chamada, título e textos institucionais exibidos na seção Sobre do site.
          </p>
        </div>
        <ImageUpload label="Foto da seção Sobre" value={draft.aboutImage} onChange={(aboutImage) => setDraft({ ...draft, aboutImage })} />
        <div className="grid gap-5 md:grid-cols-2">
          <Text label="Chamada pequena" value={draft.aboutEyebrow} onChange={(aboutEyebrow) => setDraft({ ...draft, aboutEyebrow })} />
          <Text label="Título da seção" value={draft.aboutTitle} onChange={(aboutTitle) => setDraft({ ...draft, aboutTitle })} />
        </div>
        <Area label="História" value={draft.story} onChange={(story) => setDraft({ ...draft, story })} />
        <div className="grid gap-5 md:grid-cols-3">
          <Area label="Missão" value={draft.mission} onChange={(mission) => setDraft({ ...draft, mission })} />
          <Area label="Visão" value={draft.vision} onChange={(vision) => setDraft({ ...draft, vision })} />
          <Area label="Valores" value={draft.values} onChange={(values) => setDraft({ ...draft, values })} />
        </div>
      </section>
    </PanelForm>
  );
}

function ServicesEditor({ services, onSaved }: { services: Service[]; onSaved: () => void }) {
  const [items, setItems] = useState(services);
  const mutation = useMutation({ mutationFn: saveServices, onSuccess: onSaved });
  return (
    <PanelForm onSubmit={() => mutation.mutate(items)} pending={mutation.isPending}>
      <button type="button" className="button-secondary w-fit" onClick={() => setItems([{ id: crypto.randomUUID(), title: 'Novo serviço', description: '', image: '' }, ...items])}>Criar serviço</button>
      {items.map((service, index) => (
        <EditorCard key={service.id} onDelete={() => setItems(items.filter((item) => item.id !== service.id))}>
          <Text label="Título" value={service.title} onChange={(title) => setItems(update(items, index, { ...service, title }))} />
          <Area label="Descrição" value={service.description} onChange={(description) => setItems(update(items, index, { ...service, description }))} />
          <ImageUpload label="Imagem" value={service.image} onChange={(image) => setItems(update(items, index, { ...service, image }))} />
        </EditorCard>
      ))}
    </PanelForm>
  );
}

function ProjectsEditor({ projects, onSaved }: { projects: Project[]; onSaved: () => void }) {
  const [items, setItems] = useState(projects);
  const mutation = useMutation({ mutationFn: saveProjects, onSuccess: onSaved });
  return (
    <PanelForm onSubmit={() => mutation.mutate(items)} pending={mutation.isPending}>
      <button type="button" className="button-secondary w-fit" onClick={() => setItems([emptyProject(), ...items])}>Criar projeto</button>
      {items.map((project, index) => (
        <EditorCard key={project.id} onDelete={() => setItems(items.filter((item) => item.id !== project.id))}>
          <div className="grid gap-5 md:grid-cols-2">
            <Text label="Título" value={project.title} onChange={(title) => setItems(update(items, index, { ...project, title, slug: slugify(title) }))} />
            <Text label="Categoria" value={project.category} onChange={(category) => setItems(update(items, index, { ...project, category }))} />
            <Text label="Localização" value={project.location} onChange={(location) => setItems(update(items, index, { ...project, location }))} />
            <Text label="Data" type="date" value={project.date} onChange={(date) => setItems(update(items, index, { ...project, date }))} />
          </div>
          <label className="flex items-center gap-3 text-sm font-medium">
            <input type="checkbox" checked={project.featured} onChange={(event) => setItems(update(items, index, { ...project, featured: event.target.checked }))} />
            Destacar projeto
          </label>
          <Area label="Descrição curta" value={project.shortDescription} onChange={(shortDescription) => setItems(update(items, index, { ...project, shortDescription }))} />
          <Area label="Descrição completa" value={project.fullDescription} onChange={(fullDescription) => setItems(update(items, index, { ...project, fullDescription }))} />
          <Text label="Serviços executados (separados por vírgula)" value={project.services.join(', ')} onChange={(value) => setItems(update(items, index, { ...project, services: value.split(',').map((item) => item.trim()).filter(Boolean) }))} />
          <ImageUpload label="Imagem principal" value={project.coverImage} onChange={(coverImage) => setItems(update(items, index, { ...project, coverImage }))} />
          <ImageUpload label="Galeria" value="" multiple values={project.gallery} onChange={() => undefined} onChangeMany={(gallery) => setItems(update(items, index, { ...project, gallery }))} />
          <section className="grid gap-5 rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
            <div>
              <h3 className="font-semibold">Antes e Depois</h3>
              <p className="mt-1 text-sm leading-6 text-zinc-500">Use este projeto também como comparação visual no site. As duas imagens são opcionais.</p>
            </div>
            <label className="flex items-center gap-3 text-sm font-medium">
              <input type="checkbox" checked={project.beforeAfterEnabled ?? false} onChange={(event) => setItems(update(items, index, { ...project, beforeAfterEnabled: event.target.checked }))} />
              Publicar este projeto na seção Antes e Depois
            </label>
            <ImageUpload label="Imagem Antes" value={project.beforeImage ?? ''} onChange={(beforeImage) => setItems(update(items, index, { ...project, beforeImage }))} cropHint="A imagem será mantida inteira, sem corte." />
            <ImageUpload label="Imagem Depois" value={project.afterImage ?? ''} onChange={(afterImage) => setItems(update(items, index, { ...project, afterImage }))} cropHint="A imagem será mantida inteira, sem corte." />
            <Area label="Descrição do Antes e Depois" value={project.beforeAfterDescription ?? ''} onChange={(beforeAfterDescription) => setItems(update(items, index, { ...project, beforeAfterDescription }))} />
          </section>
        </EditorCard>
      ))}
    </PanelForm>
  );
}

function TestimonialsEditor({ testimonials, onSaved }: { testimonials: Testimonial[]; onSaved: () => void }) {
  const [items, setItems] = useState(testimonials);
  const mutation = useMutation({ mutationFn: saveTestimonials, onSuccess: onSaved });
  return (
    <PanelForm onSubmit={() => mutation.mutate(items)} pending={mutation.isPending}>
      <button type="button" className="button-secondary w-fit" onClick={() => setItems([{ id: crypto.randomUUID(), name: 'Novo cliente', city: '', comment: '', rating: 5 }, ...items])}>Criar depoimento</button>
      {items.map((testimonial, index) => (
        <EditorCard key={testimonial.id} onDelete={() => setItems(items.filter((item) => item.id !== testimonial.id))}>
          <div className="grid gap-5 md:grid-cols-3">
            <Text label="Nome" value={testimonial.name} onChange={(name) => setItems(update(items, index, { ...testimonial, name }))} />
            <Text label="Cidade" value={testimonial.city} onChange={(city) => setItems(update(items, index, { ...testimonial, city }))} />
            <Text label="Nota" type="number" value={String(testimonial.rating)} onChange={(rating) => setItems(update(items, index, { ...testimonial, rating: Number(rating) }))} />
          </div>
          <Area label="Comentário" value={testimonial.comment} onChange={(comment) => setItems(update(items, index, { ...testimonial, comment }))} />
        </EditorCard>
      ))}
    </PanelForm>
  );
}

function TeamEditor({ members, onSaved }: { members: TeamMember[]; onSaved: () => void }) {
  const [items, setItems] = useState(members);
  const mutation = useMutation({ mutationFn: saveTeamMembers, onSuccess: onSaved });

  function emptyMember(): TeamMember {
    return { id: crypto.randomUUID(), name: '', phone: '', instagramUrl: '', role: '', photoUrl: '', description: '', sortOrder: items.length };
  }

  return (
    <PanelForm onSubmit={() => mutation.mutate(items)} pending={mutation.isPending}>
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
        <h2 className="text-xl font-semibold">Equipe PintarBH</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-500">Cadastre as pessoas que fazem parte da equipe. Elas serão apresentadas como equipe no site, sem o rótulo de funcionários.</p>
      </div>
      <button type="button" className="button-secondary w-fit" onClick={() => setItems([...items, emptyMember()])}><Plus className="h-5 w-5" /> Adicionar pessoa à equipe</button>
      {items.map((member, index) => (
        <EditorCard key={member.id} onDelete={() => setItems(items.filter((item) => item.id !== member.id))}>
          <div className="grid gap-5 md:grid-cols-2">
            <Text label="Nome" value={member.name} onChange={(name) => setItems(update(items, index, { ...member, name }))} />
            <Text label="Número / WhatsApp" value={member.phone} onChange={(phone) => setItems(update(items, index, { ...member, phone }))} />
            <Text label="Instagram" value={member.instagramUrl} onChange={(instagramUrl) => setItems(update(items, index, { ...member, instagramUrl }))} placeholder="https://instagram.com/seuusuario" />
            <Text label="Função na equipe (opcional)" value={member.role} onChange={(role) => setItems(update(items, index, { ...member, role }))} />
          </div>
          <ImageUpload label="Foto" value={member.photoUrl} onChange={(photoUrl) => setItems(update(items, index, { ...member, photoUrl }))} cropAspect={1} cropHint="Use uma foto vertical ou quadrada. O enquadramento será padronizado no site." />
          <Area label="Apresentação curta (opcional)" value={member.description} onChange={(description) => setItems(update(items, index, { ...member, description }))} />
        </EditorCard>
      ))}
    </PanelForm>
  );
}

function ContactsView({ contacts }: { contacts: Awaited<ReturnType<typeof getContacts>> }) {
  const mutation = useMutation({ mutationFn: deleteContact });
  if (!contacts.length) return <div className="rounded-2xl bg-white p-8 text-sm text-zinc-500 ring-1 ring-zinc-200">Nenhum contato recebido ainda.</div>;
  return (
    <div className="grid gap-4">
      {contacts.map((contact) => (
        <article key={contact.id} className="rounded-2xl bg-white p-6 ring-1 ring-zinc-200">
          <div className="flex flex-col justify-between gap-2 md:flex-row">
            <div>
              <h2 className="text-lg font-semibold">{contact.name}</h2>
              <p className="text-sm text-zinc-500">{contact.email} · {contact.phone}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-zinc-500">{new Date(contact.createdAt).toLocaleString('pt-BR')}</span>
              <button type="button" className="grid h-9 w-9 place-items-center rounded-full border border-red-200 text-red-600 hover:bg-red-50" title="Apagar contato" onClick={() => { if (window.confirm('Apagar este contato?')) void mutation.mutateAsync(contact.id); }}><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-zinc-600">{contact.message}</p>
        </article>
      ))}
    </div>
  );
}

function VisitsView({ visits, onRefresh, settingsWhatsapp }: { visits: Awaited<ReturnType<typeof getVisits>>; onRefresh: () => void; settingsWhatsapp: string }) {
  const [filter, setFilter] = useState<'all' | VisitStatus>('all');
  const visible = filter === 'all' ? visits : visits.filter((visit) => visit.status === filter);

  if (!visits.length) return <div className="rounded-2xl bg-white p-8 text-sm text-zinc-500 ring-1 ring-zinc-200">Nenhuma solicitação de visita recebida ainda.</div>;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap gap-2">
        {[
          ['all', 'Todas'],
          ['pending', 'Pendentes'],
          ['confirmed', 'Confirmadas'],
          ['completed', 'Concluídas'],
          ['cancelled', 'Canceladas'],
        ].map(([value, label]) => (
          <button key={value} type="button" onClick={() => setFilter(value as 'all' | VisitStatus)} className={`rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${filter === value ? 'bg-zinc-950 text-white ring-zinc-950' : 'bg-white text-zinc-600 ring-zinc-200 hover:bg-zinc-50'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-4">
        {visible.map((visit) => (
          <article key={visit.id} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">{visitStatusLabel(visit.status)}</p>
                <h2 className="mt-2 text-xl font-semibold">{visit.name}</h2>
                <p className="mt-1 text-sm text-zinc-500">{visit.phone} · {visit.serviceType}</p>
              </div>
              <span className="text-xs text-zinc-500">{new Date(visit.createdAt).toLocaleString('pt-BR')}</span>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <Info label="Endereço / bairro" value={visit.address} />
              <Info label="Data preferencial" value={new Date(`${visit.preferredDate}T12:00:00`).toLocaleDateString('pt-BR')} />
              <Info label="Período" value={visit.preferredPeriod} />
              <Info label="Observações" value={visit.observations} />
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <select
                className="field max-w-xs"
                value={visit.status}
                onChange={async (event) => {
                  try {
                    await updateVisitStatus(visit.id, event.target.value as VisitStatus);
                    onRefresh();
                  } catch {
                    window.alert('Não foi possível atualizar o status da visita.');
                  }
                }}
              >
                <option value="pending">Pendente</option>
                <option value="confirmed">Confirmada</option>
                <option value="completed">Concluída</option>
                <option value="cancelled">Cancelada</option>
              </select>
              <a href={whatsappUrl(settingsWhatsapp, visitWhatsappMessage(visit))} target="_blank" rel="noopener noreferrer" className="button-secondary">
                <MessageCircle className="h-5 w-5" /> Falar no WhatsApp
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function visitStatusLabel(status: VisitStatus) {
  return {
    pending: 'Pendente',
    confirmed: 'Confirmada',
    completed: 'Concluída',
    cancelled: 'Cancelada',
  }[status];
}

function QuotesView({ quotes, onRefresh }: { quotes: Quote[]; onRefresh: () => void }) {
  const [selectedId, setSelectedId] = useState<string | null>(quotes[0]?.id ?? null);

  useEffect(() => {
    if (selectedId && !quotes.some((quote) => quote.id === selectedId)) setSelectedId(quotes[0]?.id ?? null);
    if (!selectedId && quotes[0]) setSelectedId(quotes[0].id);
  }, [quotes, selectedId]);

  if (!quotes.length) {
    return <div className="rounded-2xl bg-white p-8 text-sm text-zinc-500 ring-1 ring-zinc-200">Nenhuma solicitação de orçamento recebida ainda.</div>;
  }

  const selected = quotes.find((quote) => quote.id === selectedId) ?? quotes[0];

  return (
    <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
      <div className="grid content-start gap-3">
        {quotes.map((quote) => (
          <button
            key={quote.id}
            type="button"
            onClick={() => setSelectedId(quote.id)}
            className={`rounded-2xl p-5 text-left ring-1 transition ${selected.id === quote.id ? 'bg-zinc-950 text-white ring-zinc-950' : 'bg-white text-zinc-950 ring-zinc-200 hover:bg-zinc-50'}`}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] opacity-70">{quote.quoteNumber}</span>
              <span className="rounded-full bg-white/10 px-2 py-1 text-[11px] font-medium">{quote.status}</span>
            </div>
            <p className="mt-4 font-semibold">{quote.name}</p>
            <p className="mt-1 text-sm opacity-70">{quote.city} · {quote.propertyType}</p>
            <p className="mt-3 text-xs opacity-60">{new Date(quote.createdAt).toLocaleString('pt-BR')}</p>
          </button>
        ))}
      </div>
      <div className="grid gap-3">
        <div className="flex justify-end">
          <button type="button" className="button-secondary border-red-200 text-red-600 hover:bg-red-50" onClick={async () => { if (!window.confirm('Apagar este orçamento e os arquivos relacionados?')) return; try { await deleteQuote(selected); onRefresh(); } catch { window.alert('Não foi possível apagar o orçamento.'); } }}><Trash2 className="h-4 w-4" /> Apagar orçamento</button>
        </div>
        <QuoteEditor quote={selected} onSaved={onRefresh} />
      </div>
    </div>
  );
}

function emptyQuoteItem(): Quote['serviceItems'][number] {
  return { id: crypto.randomUUID(), description: '', quantity: 1, unit: 'un.', unitPrice: 0, total: 0 };
}

function normalizeQuoteItems(items: Quote['serviceItems'] | undefined) {
  return (items ?? []).map((item) => ({
    id: item.id || crypto.randomUUID(),
    description: item.description || '',
    quantity: Number(item.quantity) || 0,
    unit: item.unit || 'un.',
    unitPrice: Number(item.unitPrice) || 0,
    total: Number(item.total) || (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
  }));
}

function QuoteItemsEditor({
  title,
  items,
  onChange,
}: {
  title: string;
  items: Quote['serviceItems'];
  onChange: (items: Quote['serviceItems']) => void;
}) {
  function updateItem(index: number, patch: Partial<Quote['serviceItems'][number]>) {
    onChange(items.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      const next = { ...item, ...patch };
      next.total = (Number(next.quantity) || 0) * (Number(next.unitPrice) || 0);
      return next;
    }));
  }

  function removeItem(index: number) {
    onChange(items.filter((_, itemIndex) => itemIndex !== index));
  }

  return (
    <div className="mt-6 rounded-2xl border border-zinc-200 p-5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h4 className="text-lg font-semibold">{title}</h4>
          <p className="text-xs text-zinc-500">Cada item aparece separado no PDF, com quantidade, valor unitário e total.</p>
        </div>
        <button type="button" className="button-secondary" onClick={() => onChange([...items, emptyQuoteItem()])}>
          <Plus className="h-4 w-4" /> Adicionar item
        </button>
      </div>
      <div className="mt-4 grid gap-3">
        {items.map((item, index) => (
          <div key={item.id} className="grid gap-3 rounded-xl bg-zinc-50 p-3 md:grid-cols-[minmax(0,1fr)_90px_90px_130px_120px_42px] md:items-end">
            <Text label="Item" value={item.description} onChange={(description) => updateItem(index, { description })} />
            <Text label="Qtd." type="number" value={String(item.quantity)} onChange={(value) => updateItem(index, { quantity: Number(value) || 0 })} />
            <Text label="Un." value={item.unit} onChange={(unit) => updateItem(index, { unit })} />
            <Text label="Valor unitário" type="number" value={String(item.unitPrice)} onChange={(value) => updateItem(index, { unitPrice: Number(value) || 0 })} />
            <div><span className="mb-2 block text-sm font-medium text-zinc-700">Total</span><div className="rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm">{item.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div></div>
            <button type="button" onClick={() => removeItem(index)} className="grid h-11 place-items-center rounded-lg border border-zinc-200 text-red-600 hover:bg-white" aria-label="Remover item"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        {!items.length && <p className="rounded-xl border border-dashed border-zinc-300 p-4 text-sm text-zinc-500">Nenhum item adicionado.</p>}
      </div>
    </div>
  );
}

function QuoteEditor({ quote, onSaved }: { quote: Quote; onSaved: () => void }) {
  const [draft, setDraft] = useState(quote);
  const [feedback, setFeedback] = useState('');
  const [fileUrls, setFileUrls] = useState<string[]>([]);
  const saveMutation = useMutation({ mutationFn: updateQuote });
  const generateMutation = useMutation({ mutationFn: generateFinalQuote });

  useEffect(() => {
    setDraft(quote);
    setFeedback('');
    let active = true;
    void Promise.all(quote.images.map((image) => getQuoteImageUrl(image.imagePath))).then((urls) => {
      if (active) setFileUrls(urls.filter((url): url is string => Boolean(url)));
    });
    return () => { active = false; };
  }, [quote]);

  const serviceItems = normalizeQuoteItems(draft.serviceItems);
  const materialItems = normalizeQuoteItems(draft.materialItems);
  const itemLaborTotal = serviceItems.reduce((sum, item) => sum + item.total, 0);
  const itemMaterialTotal = materialItems.reduce((sum, item) => sum + item.total, 0);
  const laborAmount = serviceItems.length ? itemLaborTotal : (draft.laborAmount ?? 0);
  const materialsAmount = materialItems.length ? itemMaterialTotal : (draft.materialsAmount ?? 0);
  const total = Math.max(0, laborAmount + materialsAmount + (draft.otherAmount ?? 0) - (draft.discountAmount ?? 0));

  async function save() {
    try {
      await saveMutation.mutateAsync({ ...draft, serviceItems, materialItems, laborAmount, materialsAmount, totalAmount: total });
      setFeedback('Análise salva.');
      onSaved();
    } catch {
      setFeedback('Não foi possível salvar a análise.');
    }
  }

  async function generate() {
    try {
      const result = await generateMutation.mutateAsync({ ...draft, serviceItems, materialItems, laborAmount, materialsAmount, totalAmount: total });
      setFeedback('PDF final gerado com sucesso. Ele ficará disponível no painel para a equipe enviar ao cliente manualmente.');
      onSaved();
    } catch {
      setFeedback('Não foi possível gerar o orçamento final.');
    }
  }

  return (
    <div className="grid gap-5">
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">{quote.quoteNumber}</p>
            <h2 className="mt-2 text-2xl font-semibold">{quote.name}</h2>
            <p className="mt-1 text-sm text-zinc-500">{quote.email} · {quote.phone}</p>
          </div>
          <span className="rounded-full bg-zinc-100 px-3 py-2 text-xs font-semibold uppercase">{quote.status}</span>
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Info label="Imóvel" value={quote.propertyType} />
          <Info label="Local" value={[quote.city, quote.neighborhood].filter(Boolean).join(' · ')} />
          <Info label="Endereço" value={quote.address} />
          <Info label="Serviços" value={quote.serviceTypes.join(', ')} />
          <Info label="Ambientes" value={quote.environments ? String(quote.environments) : 'Não informado'} />
          <Info label="Área" value={quote.area ? `${quote.area} m²` : 'Não informada'} />
          <Info label="Cor / acabamento" value={[quote.color, quote.finish].filter(Boolean).join(' · ')} />
          <Info label="Início / urgência" value={[quote.desiredStartDate, quote.urgency].filter(Boolean).join(' · ')} />
        </div>
        <div className="mt-5 rounded-xl bg-zinc-50 p-4 text-sm leading-6 text-zinc-700">{quote.description}</div>
        {fileUrls.length > 0 && (
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
            {fileUrls.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl ring-1 ring-zinc-200"><img src={url} alt={`Referência ${index + 1}`} className="aspect-square w-full object-cover" /></a>)}
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          {quote.requestPdfPath && <FileLink path={quote.requestPdfPath} label="Abrir solicitação em PDF" />}
          {quote.finalPdfPath && <FileLink path={quote.finalPdfPath} label="Abrir orçamento final" />}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
        <h3 className="text-xl font-semibold">Montar orçamento</h3>
        <p className="mt-2 text-sm leading-6 text-zinc-500">Informe os valores e condições. O total é calculado automaticamente.</p>
        <QuoteItemsEditor title="Serviços / mão de obra" items={serviceItems} onChange={(serviceItems) => setDraft({ ...draft, serviceItems, laborAmount: serviceItems.reduce((sum, item) => sum + item.total, 0) })} />
        <QuoteItemsEditor title="Tintas e materiais" items={materialItems} onChange={(materialItems) => setDraft({ ...draft, materialItems, materialsAmount: materialItems.reduce((sum, item) => sum + item.total, 0) })} />
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Money label="Outros" value={draft.otherAmount ?? 0} onChange={(value) => setDraft({ ...draft, otherAmount: value })} />
          <Money label="Desconto" value={draft.discountAmount ?? 0} onChange={(value) => setDraft({ ...draft, discountAmount: value })} />
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Text label="Prazo estimado" value={draft.duration} onChange={(duration) => setDraft({ ...draft, duration })} />
          <Text label="Condições de pagamento" value={draft.paymentTerms} onChange={(paymentTerms) => setDraft({ ...draft, paymentTerms })} />
        </div>
        <Area label="Observações do orçamento" value={draft.adminNotes} onChange={(adminNotes) => setDraft({ ...draft, adminNotes })} />
        <div className="mt-5 rounded-2xl bg-zinc-950 p-5 text-white">
          <p className="text-sm text-zinc-400">Total do orçamento</p>
          <p className="mt-1 text-3xl font-semibold">{total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className="button-secondary" onClick={() => void save()} disabled={saveMutation.isPending || generateMutation.isPending}>
            <Save className="h-5 w-5" /> {saveMutation.isPending ? 'Salvando...' : 'Salvar análise'}
          </button>
          <button type="button" className="button-primary" onClick={() => void generate()} disabled={saveMutation.isPending || generateMutation.isPending}>
            <FileText className="h-5 w-5" /> {generateMutation.isPending ? 'Gerando PDF...' : 'Gerar PDF para envio manual'}
          </button>
          <button
            type="button"
            className="button-secondary"
            onClick={async () => {
              const popup = window.open('about:blank', '_blank');
              try {
                const pdfUrl = draft.finalPdfPath ? await getQuoteFileUrl(draft.finalPdfPath) : null;
                const message = `Olá, ${draft.name}! Seu orçamento da PintarBH está pronto. Protocolo: ${draft.quoteNumber}.${pdfUrl ? ` Segue o PDF do orçamento: ${pdfUrl}` : ' O PDF está disponível para envio no painel.'}`;
                const whatsapp = `https://wa.me/${draft.phone.replace(/\\D/g, '')}?text=${encodeURIComponent(message)}`;
                if (popup) popup.location.href = whatsapp;
                else window.open(whatsapp, '_blank', 'noopener,noreferrer');
              } catch {
                if (popup) popup.close();
              }
            }}
          >
            <MessageCircle className="h-5 w-5" /> Enviar PDF pelo WhatsApp
          </button>
        </div>
        {feedback && <p className="mt-4 text-sm font-medium text-zinc-600" role="status">{feedback}</p>}
      </section>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-400">{label}</p><p className="mt-1 text-sm text-zinc-700">{value || 'Não informado'}</p></div>;
}

function Money({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <label className="block"><span className="mb-2 block text-sm font-medium text-zinc-700">{label}</span><input className="field" type="number" min="0" step="0.01" value={value} onChange={(event) => onChange(Number(event.target.value) || 0)} /></label>;
}

function FileLink({ path, label }: { path: string; label: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { void getQuoteFileUrl(path).then(setUrl).catch(() => setUrl(null)); }, [path]);
  if (!url) return null;
  return <a className="button-secondary" href={url} target="_blank" rel="noreferrer"><FileText className="h-5 w-5" /> {label}</a>;
}

function SeoEditor({ settings, onSaved }: { settings: SiteSettings; onSaved: () => void }) {
  const [draft, setDraft] = useState(settings);
  const mutation = useMutation({ mutationFn: saveSettings, onSuccess: onSaved });
  const score = useMemo(() => Math.min(100, Math.round(((draft.seoTitle.length > 20 ? 40 : 15) + (draft.seoDescription.length > 80 ? 40 : 15) + 20))), [draft]);
  return (
    <PanelForm onSubmit={() => mutation.mutate(draft)} pending={mutation.isPending}>
      <div className="rounded-2xl bg-white p-6 ring-1 ring-zinc-200">
        <p className="text-sm text-zinc-500">Pontuação editorial</p>
        <p className="mt-2 text-4xl font-semibold">{score}%</p>
      </div>
      <Text label="Meta title" value={draft.seoTitle} onChange={(seoTitle) => setDraft({ ...draft, seoTitle })} />
      <Area label="Meta description" value={draft.seoDescription} onChange={(seoDescription) => setDraft({ ...draft, seoDescription })} />
    </PanelForm>
  );
}

function PanelForm({ children, onSubmit, pending }: { children: React.ReactNode; onSubmit: () => void; pending: boolean }) {
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {children}
      <button className="button-primary w-fit" disabled={pending}>
        <Save className="h-5 w-5" /> {pending ? 'Salvando...' : 'Salvar alterações'}
      </button>
    </form>
  );
}

function EditorCard({ children, onDelete }: { children: React.ReactNode; onDelete: () => void }) {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
      <div className="mb-5 flex justify-end">
        <button type="button" onClick={onDelete} className="grid h-10 w-10 place-items-center rounded-full border border-zinc-200 text-red-600" title="Excluir">
          <Trash2 className="h-5 w-5" />
        </button>
      </div>
      <div className="grid gap-5">{children}</div>
    </div>
  );
}

function Text({ label, value, onChange, type = 'text', placeholder }: { label: string; value: string; onChange: (value: string) => void; type?: string; placeholder?: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-zinc-700">{label}</span>
      <input className="field" type={type} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Area({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-zinc-700">{label}</span>
      <textarea className="field min-h-28 resize-y" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function update<T>(items: T[], index: number, item: T) {
  return items.map((current, itemIndex) => (itemIndex === index ? item : current));
}

function emptyProject(): Project {
  const title = 'Novo projeto';
  return {
    id: crypto.randomUUID(),
    slug: slugify(title),
    title,
    category: '',
    location: '',
    date: new Date().toISOString().slice(0, 10),
    coverImage: '',
    gallery: [],
    shortDescription: '',
    fullDescription: '',
    services: [],
    featured: false,
    beforeImage: '',
    afterImage: '',
    beforeAfterEnabled: false,
    beforeAfterDescription: '',
  };
}
