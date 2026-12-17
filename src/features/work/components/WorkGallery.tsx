'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import CallToAction from '@/components/ui/CallToAction'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, ArrowRight, ArrowUpRight, Play, X } from 'lucide-react'

interface Category { id: string; name: string; slug: string; color?: string | null; order?: number | null }
interface Project {
  id: string; title: string; slug: string; subtitle?: string | null
  shortDescription?: string | null; thumbnailUrl?: string | null
  featuredImageUrl?: string | null; heroImageUrl?: string | null
  heroVideoUrl?: string | null; externalUrl?: string | null
  client?: string | null; myRole?: string | null
  year?: string | null; category?: Category | null
}

const DISCIPLINE_NOTES: Record<string, string> = {
  'graphic-design': 'Brand systems, social campaigns and print.',
  'animation': 'Character animation and short films in 2D and 3D.',
  '3d-design': 'Modelling, lighting and rendering in Autodesk Maya.',
  'video-editing': 'Showreels, ads and promotional edits.',
  'motion-design': 'Motion graphics, typography and animated explainers.',
  'ai-video': 'Generative video and visual experiments.',
  'web-design': 'Websites, landing pages and web apps, designed and built.',
}

const INDEX_DIGITS = 2
// The first row of tiles is above the fold on desktop, so load it eagerly.
const EAGER_TILES = 3

const pad = (n: number) => n.toString().padStart(INDEX_DIGITS, '0')
const coverOf = (p: Project) => p.thumbnailUrl || p.featuredImageUrl || p.heroImageUrl
const isVideo = (p: Project) => Boolean(p.heroVideoUrl)
const isInternal = (url: string) => url.startsWith('/')

export default function WorkGallery({ projects, categories }: { projects: Project[]; categories: Category[] }) {
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  // Disciplines in their configured order, each with its projects in their configured order.
  const groups = useMemo(() => categories
    .map(category => ({ category, items: projects.filter(p => p.category?.id === category.id) }))
    .filter(group => group.items.length > 0), [categories, projects])
  const uncategorised = projects.filter(p => !p.category)
  const visibleGroups = activeCategory ? groups.filter(g => g.category.slug === activeCategory) : groups
  // The preview steps through projects in the order they appear on the page.
  const sequence = useMemo(() => [...visibleGroups.flatMap(g => g.items), ...(activeCategory ? [] : uncategorised)], [visibleGroups, uncategorised, activeCategory])
  const openIndex = openId ? sequence.findIndex(p => p.id === openId) : -1
  const open = openIndex >= 0 ? sequence[openIndex] : null

  const step = useCallback((delta: number) => {
    if (openIndex < 0 || sequence.length === 0) return
    setOpenId(sequence[(openIndex + delta + sequence.length) % sequence.length].id)
  }, [openIndex, sequence])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, step])

  const years = projects.map(p => Number(p.year)).filter(Boolean)
  const span = years.length ? `${Math.min(...years)}–${Math.max(...years)}` : null

  const tile = (project: Project, index: number) => {
    const image = coverOf(project)
    return <li key={project.id} className="work-tile">
      <button type="button" className="work-tile-button" onClick={() => setOpenId(project.id)} aria-haspopup="dialog" data-cursor="view">
        <span className="work-tile-media">
          {image ? <Image src={image} alt="" fill sizes="(max-width: 640px) 100vw, (max-width: 1100px) 50vw, 33vw" priority={index < EAGER_TILES} /> : <span className="work-tile-placeholder" aria-hidden="true">{pad(index + 1)}</span>}
          {isVideo(project) && <span className="work-tile-badge"><Play aria-hidden="true" />Video</span>}
          <span className="work-tile-view" aria-hidden="true">View <ArrowUpRight /></span>
        </span>
        <span className="work-tile-label">
          <span className="work-tile-title">{project.title}</span>
          <span className="work-tile-year">{project.year}</span>
        </span>
      </button>
    </li>
  }

  return (
    <div className="portfolio-page work-page">
      <div className="page-shell">
        <header className="page-hero page-hero-row page-enter">
          <div><span className="page-kicker">ADNAN / Portfolio</span><h1 className="page-heading">Selected work.</h1></div>
          <div className="work-hero-side">
            <p className="page-lede">Graphic design, animation, video, and digital experiences. Selected work by Sayyed Adnan Ali.</p>
            <dl className="work-stats">
              <div><dt>Projects</dt><dd>{pad(projects.length)}</dd></div>
              <div><dt>Disciplines</dt><dd>{pad(groups.length)}</dd></div>
              {span && <div><dt>Years</dt><dd>{span}</dd></div>}
            </dl>
          </div>
        </header>

        <nav className="work-toolbar page-divider" aria-label="Filter projects by discipline">
          <div className="work-filters" role="group">
            <button className="work-filter" aria-pressed={activeCategory === null} onClick={() => setActiveCategory(null)}>All<span className="work-filter-count" aria-hidden="true">{pad(projects.length)}</span></button>
            {groups.map(({ category, items }) => <button key={category.id} className="work-filter" aria-pressed={activeCategory === category.slug} onClick={() => setActiveCategory(category.slug)}>{category.name}<span className="work-filter-count" aria-hidden="true">{pad(items.length)}</span></button>)}
          </div>
        </nav>
        <p className="sr-only" role="status" aria-live="polite">{sequence.length} {sequence.length === 1 ? 'project' : 'projects'}{activeCategory ? ` in ${visibleGroups[0]?.category.name}` : ''}</p>

        <div className="work-sections">
          {visibleGroups.map(({ category, items }) => {
            const number = groups.findIndex(g => g.category.id === category.id) + 1
            return <section key={category.id} className="work-section" aria-labelledby={`work-${category.slug}`}>
              <header className="work-section-head">
                <span className="work-section-index">{pad(number)}</span>
                <h2 id={`work-${category.slug}`}>{category.name}</h2>
                {DISCIPLINE_NOTES[category.slug] && <p>{DISCIPLINE_NOTES[category.slug]}</p>}
                <span className="work-section-count">{pad(items.length)} {items.length === 1 ? 'project' : 'projects'}</span>
              </header>
              <ul className="work-tiles">{items.map(tile)}</ul>
            </section>
          })}
          {!activeCategory && uncategorised.length > 0 && <section className="work-section" aria-label="Other projects">
            <ul className="work-tiles">{uncategorised.map(tile)}</ul>
          </section>}
        </div>

        <CallToAction eyebrow="The next project could be yours" title="Have something in mind?" href="/contact" label="Let’s talk" />
      </div>

      <dialog ref={dialogRef} className="work-preview" aria-labelledby="work-preview-title" onClose={() => setOpenId(null)} onClick={e => { if (e.target === e.currentTarget) setOpenId(null) }}>
        {open && <div className="work-preview-panel">
          <div className="work-preview-copy">
            <span className="page-kicker">{pad(openIndex + 1)} / {pad(sequence.length)} · {open.category?.name || 'Project'}</span>
            <h2 id="work-preview-title">{open.title}</h2>
            {open.shortDescription && <p className="work-preview-text">{open.shortDescription}</p>}
            {(open.client || open.myRole || open.year) && <dl className="work-preview-meta">
              {open.client && <div><dt>Client</dt><dd>{open.client}</dd></div>}
              {open.myRole && <div><dt>Role</dt><dd>{open.myRole}</dd></div>}
              {open.year && <div><dt>Year</dt><dd>{open.year}</dd></div>}
            </dl>}
            <div className="work-preview-actions">
              <Link href={`/work/${open.slug}`} className="page-button page-button-primary">View case study <ArrowRight aria-hidden="true" /></Link>
              {open.externalUrl && <a href={open.externalUrl} target="_blank" rel="noopener noreferrer" className="page-button">{isInternal(open.externalUrl) ? 'Open live site' : 'Open project'} <ArrowUpRight aria-hidden="true" /></a>}
            </div>
          </div>
          <Link href={`/work/${open.slug}`} className="work-preview-media" tabIndex={-1} aria-hidden="true">
            {(open.featuredImageUrl || coverOf(open)) && <Image key={open.id} src={(open.featuredImageUrl || coverOf(open))!} alt="" fill sizes="(max-width: 900px) 100vw, 62vw" />}
            {isVideo(open) && <span className="work-tile-badge"><Play aria-hidden="true" />Video</span>}
          </Link>
          <div className="work-preview-controls">
            <button type="button" onClick={() => step(-1)} aria-label="Previous project"><ArrowLeft aria-hidden="true" /></button>
            <button type="button" onClick={() => step(1)} aria-label="Next project"><ArrowRight aria-hidden="true" /></button>
            <button type="button" className="work-preview-close" onClick={() => setOpenId(null)} autoFocus>Close <X aria-hidden="true" /></button>
          </div>
        </div>}
      </dialog>
    </div>
  )
}
