import usePageMeta from '../hooks/usePageMeta'
import { metaFor } from '../data/pageMeta'
import WorkshopDeckPage from './WorkshopDeckPage'
import { SMALL_BUSINESS, fillBusiness } from '../data/aiForSmallBusiness'

export default function AiForSmallBusinessPage() {
  usePageMeta(metaFor(SMALL_BUSINESS.path))

  return <WorkshopDeckPage workshop={SMALL_BUSINESS} fill={fillBusiness} />
}
