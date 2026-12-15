import { defaultProjects, defaultServices, defaultSettings, defaultTestimonials } from '../data/seed';
import { sanitizeText, slugify } from '../lib/utils';
import { supabase } from '../lib/supabase';
import type { ContactMessage, Project, Service, SiteSettings, TeamMember, Testimonial, VisitRequest, VisitStatus } from '../types';

type DbProject = {
  id: string; slug: string; title: string; category: string; location: string; date: string;
  cover_image: string; short_description: string; full_description: string; services: string[];
  featured: boolean; before_image?: string; after_image?: string; before_after_enabled?: boolean; before_after_description?: string; project_images?: { image_url: string; sort_order?: number }[];
};

type DbContact = { id: string; name: string; email: string; phone: string; message: string; created_at: string };

const keys = {
  settings: 'pintarbh:settings',
  services: 'pintarbh:services',
  projects: 'pintarbh:projects',
  testimonials: 'pintarbh:testimonials',
  contacts: 'pintarbh:contacts',
  visits: 'pintarbh:visits',
};

function readLocal<T>(key: string, fallback: T): T {
  const stored = localStorage.getItem(key);
  return stored ? (JSON.parse(stored) as T) : fallback;
}

function writeLocal<T>(key: string, value: T): T {
  localStorage.setItem(key, JSON.stringify(value));
  return value;
}

function ensureUuid(value: string) {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuid.test(value) ? value : crypto.randomUUID();
}

async function assertSupabase<T>(result: { data: T | null; error: { message: string } | null }) {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

function toInFilter(ids: string[]) {
  return '(' + ids.join(',') + ')';
}

export async function getSettings(): Promise<SiteSettings> {
  if (supabase) {
    const result = await supabase.from('site_settings').select('*').limit(1).maybeSingle();
    const data = await assertSupabase(result);
    if (data?.content) return { ...defaultSettings, ...(data.content as Partial<SiteSettings>) };
    return defaultSettings;
  }
  throw new Error('O banco de dados não está configurado. As configurações não foram carregadas.');
}

export async function saveSettings(settings: SiteSettings) {
  if (supabase) {
    await assertSupabase(await supabase.from('site_settings').upsert({
      id: 'default', content: settings, updated_at: new Date().toISOString(),
    }));
    return settings;
  }
  return writeLocal(keys.settings, settings);
}

export async function getServices(): Promise<Service[]> {
  if (supabase) {
    const data = await assertSupabase(await supabase.from('services').select('*').order('created_at'));
    return (data ?? []) as Service[];
  }
  throw new Error('O banco de dados não está configurado. Os serviços não foram carregados.');
}

export async function saveServices(services: Service[]) {
  const normalized = services.map((service) => ({ ...service, id: ensureUuid(service.id) }));

  if (supabase) {
    if (normalized.length) {
      await assertSupabase(await supabase.from('services').upsert(normalized, { onConflict: 'id' }));
      await assertSupabase(await supabase.from('services').delete().not('id', 'in', toInFilter(normalized.map((service) => service.id))));
    } else {
      await assertSupabase(await supabase.from('services').delete().not('id', 'is', null));
    }
    return normalized;
  }

  return writeLocal(keys.services, normalized);
}

export async function getProjects(): Promise<Project[]> {
  if (supabase) {
    const data = await assertSupabase(await supabase.from('projects')
      .select('*, project_images(image_url, sort_order)')
      .order('date', { ascending: false }));

    if (data?.length) {
      return (data as DbProject[]).map((project) => ({
        ...project,
        coverImage: project.cover_image,
        shortDescription: project.short_description,
        fullDescription: project.full_description,
        beforeImage: project.before_image ?? '',
        afterImage: project.after_image ?? '',
        beforeAfterEnabled: project.before_after_enabled ?? false,
        beforeAfterDescription: project.before_after_description ?? '',
        gallery: project.project_images
          ?.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
          .map((image) => image.image_url) ?? [],
      }));
    }
    return [];
  }
  throw new Error('O banco de dados não está configurado. Os projetos não foram carregados.');
}

export async function saveProjects(projects: Project[]) {
  const normalized = projects.map((project) => ({
    ...project, id: ensureUuid(project.id), slug: project.slug || slugify(project.title),
  }));

  if (supabase) {
    if (normalized.length) {
      await assertSupabase(await supabase.from('projects').upsert(
        normalized.map((project) => ({
          id: project.id, slug: project.slug, title: project.title, category: project.category,
          location: project.location, date: project.date, cover_image: project.coverImage,
          short_description: project.shortDescription, full_description: project.fullDescription,
          services: project.services, featured: project.featured,
          before_image: project.beforeImage ?? '', after_image: project.afterImage ?? '',
          before_after_enabled: project.beforeAfterEnabled ?? false,
          before_after_description: project.beforeAfterDescription ?? '',
        })),
        { onConflict: 'id' }
      ));

      const projectIds = normalized.map((project) => project.id);
      await assertSupabase(await supabase.from('projects').delete().not('id', 'in', toInFilter(projectIds)));

      for (const project of normalized) {
        await assertSupabase(await supabase.from('project_images').delete().eq('project_id', project.id));
        const galleryRows = project.gallery.map((imageUrl, sortOrder) => ({
          project_id: project.id, image_url: imageUrl, sort_order: sortOrder,
        }));
        if (galleryRows.length) {
          await assertSupabase(await supabase.from('project_images').insert(galleryRows));
        }
      }

      await assertSupabase(await supabase.from('project_images').delete().not('project_id', 'in', toInFilter(projectIds)));
    } else {
      await assertSupabase(await supabase.from('project_images').delete().not('id', 'is', null));
      await assertSupabase(await supabase.from('projects').delete().not('id', 'is', null));
    }
    return normalized;
  }

  return writeLocal(keys.projects, normalized);
}

export async function getTeamMembers(): Promise<TeamMember[]> {
  if (supabase) {
    const { data, error } = await supabase.from('team_members').select('*').order('sort_order').order('created_at');
    if (error) throw new Error(error.message);
    return (data ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      phone: item.phone ?? '',
      instagramUrl: item.instagram_url ?? '',
      role: item.role ?? '',
      photoUrl: item.photo_url ?? '',
      description: item.description ?? '',
      sortOrder: item.sort_order ?? 0,
    }));
  }
  return [];
}

export async function saveTeamMembers(members: TeamMember[]) {
  const normalized = members.map((member, index) => ({
    id: ensureUuid(member.id),
    name: sanitizeText(member.name).slice(0, 120),
    phone: sanitizeText(member.phone).slice(0, 40),
    instagram_url: sanitizeText(member.instagramUrl).slice(0, 300),
    role: sanitizeText(member.role).slice(0, 100),
    photo_url: member.photoUrl,
    description: sanitizeText(member.description).slice(0, 500),
    sort_order: index,
    updated_at: new Date().toISOString(),
  }));

  if (supabase) {
    if (normalized.length) {
      await assertSupabase(await supabase.from('team_members').upsert(normalized, { onConflict: 'id' }));
      await assertSupabase(await supabase.from('team_members').delete().not('id', 'in', toInFilter(normalized.map((member) => member.id))));
    } else {
      await assertSupabase(await supabase.from('team_members').delete().not('id', 'is', null));
    }
    return normalized.map((member) => ({
      id: member.id,
      name: member.name,
      phone: member.phone,
      instagramUrl: member.instagram_url,
      role: member.role,
      photoUrl: member.photo_url,
      description: member.description,
      sortOrder: member.sort_order,
    }));
  }
  return members;
}

export async function getTestimonials(): Promise<Testimonial[]> {
  if (supabase) {
    const data = await assertSupabase(await supabase.from('testimonials').select('*').order('created_at'));
    return (data ?? []) as Testimonial[];
  }
  throw new Error('O banco de dados não está configurado. Os depoimentos não foram carregados.');
}

export async function saveTestimonials(testimonials: Testimonial[]) {
  const normalized = testimonials.map((testimonial) => ({ ...testimonial, id: ensureUuid(testimonial.id) }));

  if (supabase) {
    if (normalized.length) {
      await assertSupabase(await supabase.from('testimonials').upsert(normalized, { onConflict: 'id' }));
      await assertSupabase(await supabase.from('testimonials').delete().not('id', 'in', toInFilter(normalized.map((testimonial) => testimonial.id))));
    } else {
      await assertSupabase(await supabase.from('testimonials').delete().not('id', 'is', null));
    }
    return normalized;
  }

  return writeLocal(keys.testimonials, normalized);
}

export async function sendContactMessage(message: Omit<ContactMessage, 'id' | 'createdAt'>) {
  const cleanMessage: ContactMessage = {
    id: crypto.randomUUID(), createdAt: new Date().toISOString(),
    name: sanitizeText(message.name), email: sanitizeText(message.email),
    phone: sanitizeText(message.phone), message: sanitizeText(message.message),
  };

  if (supabase) {
    await assertSupabase(await supabase.from('contacts').insert({
      id: cleanMessage.id, name: cleanMessage.name, email: cleanMessage.email,
      phone: cleanMessage.phone, message: cleanMessage.message, created_at: cleanMessage.createdAt,
    }));
    return cleanMessage;
  }

  const current = readLocal<ContactMessage[]>(keys.contacts, []);
  writeLocal(keys.contacts, [cleanMessage, ...current]);
  return cleanMessage;
}

export async function getContacts(): Promise<ContactMessage[]> {
  if (supabase) {
    const { data, error } = await supabase.from('contacts').select('*').order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((item) => ({ ...item, createdAt: item.created_at })) as ContactMessage[];
  }
  throw new Error('O banco de dados não está configurado. Os contatos não foram carregados.');
}

export async function deleteContact(id: string) {
  if (supabase) {
    const { error } = await supabase.from('contacts').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const current = readLocal<ContactMessage[]>(keys.contacts, []);
  writeLocal(keys.contacts, current.filter((contact) => contact.id !== id));
}

function mapVisit(row: {
  id: string;
  client_id: string | null;
  name: string;
  phone: string;
  service_type: string;
  address: string;
  preferred_date: string;
  preferred_period: string;
  observations: string | null;
  status: VisitStatus;
  created_at: string;
  updated_at: string;
}): VisitRequest {
  return {
    id: row.id,
    clientId: row.client_id,
    name: row.name,
    phone: row.phone,
    serviceType: row.service_type,
    address: row.address,
    preferredDate: row.preferred_date,
    preferredPeriod: row.preferred_period,
    observations: row.observations ?? '',
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createVisitRequest(input: {
  name: string;
  phone: string;
  serviceType: string;
  address: string;
  preferredDate: string;
  preferredPeriod: string;
  observations: string;
  clientId?: string | null;
}) {
  const clean = {
    id: crypto.randomUUID(),
    client_id: input.clientId ?? null,
    name: sanitizeText(input.name).slice(0, 120),
    phone: sanitizeText(input.phone).slice(0, 40),
    service_type: sanitizeText(input.serviceType).slice(0, 100),
    address: sanitizeText(input.address).slice(0, 240),
    preferred_date: input.preferredDate,
    preferred_period: sanitizeText(input.preferredPeriod).slice(0, 60),
    observations: sanitizeText(input.observations).slice(0, 1500),
  };

  if (!clean.name || clean.phone.length < 8 || !clean.service_type || !clean.address || !clean.preferred_date || !clean.preferred_period) {
    throw new Error('Preencha os campos obrigatórios da visita.');
  }

  if (supabase) {
    const { error } = await supabase.from('visits').insert(clean);
    if (error) throw new Error(error.message);
    return {
      id: clean.id,
      clientId: clean.client_id,
      name: clean.name,
      phone: clean.phone,
      serviceType: clean.service_type,
      address: clean.address,
      preferredDate: clean.preferred_date,
      preferredPeriod: clean.preferred_period,
      observations: clean.observations,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } satisfies VisitRequest;
  }

  const visit: VisitRequest = {
    ...clean,
    clientId: clean.client_id,
    serviceType: clean.service_type,
    preferredDate: clean.preferred_date,
    preferredPeriod: clean.preferred_period,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'pending',
  };
  const current = readLocal<VisitRequest[]>(keys.visits, []);
  return writeLocal(keys.visits, [visit, ...current])[0];
}

export async function getVisits(): Promise<VisitRequest[]> {
  if (supabase) {
    const { data, error } = await supabase.from('visits').select('*').order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapVisit);
  }
  return readLocal(keys.visits, []);
}

export async function updateVisitStatus(id: string, status: VisitStatus) {
  if (supabase) {
    const { error } = await supabase.from('visits').update({ status, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const current = readLocal<VisitRequest[]>(keys.visits, []);
  writeLocal(keys.visits, current.map((visit) => visit.id === id ? { ...visit, status, updatedAt: new Date().toISOString() } : visit));
}
