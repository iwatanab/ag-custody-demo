/**
 * Icons. Bluesky's own UI glyphs are licensed from a third party and are not
 * redistributable (see Bluesky's ASSETS.md), so this app draws Lucide icons
 * (ISC licence) through Bluesky's icon API: t-shirt sizes and a style colour.
 */
import {type ComponentType} from 'react'
import {type StyleProp, type TextStyle} from 'react-native'
import {utils} from '@bsky.app/alf'
import * as L from 'lucide-react-native'

export type IconSize = '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'
export const ICON_SIZES: Record<IconSize, number> = {
  '2xs': 8,
  xs: 12,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 28,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
}

export type IconProps = {
  size?: IconSize
  width?: number
  style?: StyleProp<TextStyle>
  fill?: string
  /** Bluesky's "filled" variants mark the current place; here the stroke thickens. */
  filled?: boolean
  /** Fill the glyph's shape with its colour, e.g. a liked heart. */
  solid?: boolean
  'aria-hidden'?: boolean
}
export type Icon = ComponentType<IconProps>

type LucideIcon = ComponentType<{size?: number; color?: string; strokeWidth?: number; fill?: string}>


function make(Glyph: LucideIcon, name: string): Icon {
  function Wrapped({size = 'md', width, style, fill, filled, solid}: IconProps) {
    const px = width ?? ICON_SIZES[size]
    const color = (utils.flatten(style) as TextStyle | undefined)?.color as string | undefined
    const ink = fill ?? color ?? 'currentColor'
    return <Glyph size={px} color={ink} strokeWidth={filled ? 2.5 : 2} fill={solid ? ink : 'none'} aria-hidden />
  }
  Wrapped.displayName = `Icon(${name})`
  return Wrapped
}

export const ArrowLeft = make(L.ArrowLeft, 'ArrowLeft')
export const ArrowRight = make(L.ArrowRight, 'ArrowRight')
export const Menu = make(L.Menu, 'Menu')
export const Search = make(L.Search, 'Search')
export const Close = make(L.X, 'Close')
export const ChevronRight = make(L.ChevronRight, 'ChevronRight')
export const ChevronDown = make(L.ChevronDown, 'ChevronDown')
export const Copy = make(L.Copy, 'Copy')
export const Check = make(L.Check, 'Check')
export const Code = make(L.Braces, 'Code')
export const Plus = make(L.Plus, 'Plus')
export const Settings = make(L.Settings, 'Settings')
export const Info = make(L.Info, 'Info')
export const ExternalLink = make(L.ExternalLink, 'ExternalLink')
export const Sun = make(L.Sun, 'Sun')

// One glyph per record type, so a type reads the same everywhere.
export const ActivityClaim = make(L.FileBadge, 'ActivityClaim')
export const Contribution = make(L.Handshake, 'Contribution')
export const ContributorInformation = make(L.IdCard, 'ContributorInformation')
export const Rights = make(L.Scale, 'Rights')
export const Collection = make(L.Layers, 'Collection')
export const Feature = make(L.Shapes, 'Feature')
export const VocabularyTag = make(L.Tag, 'VocabularyTag')
export const WorkScope = make(L.Tags, 'WorkScope')
export const Attachment = make(L.Paperclip, 'Attachment')
export const Measurement = make(L.Ruler, 'Measurement')
export const Evaluation = make(L.ClipboardCheck, 'Evaluation')
export const Acknowledgement = make(L.CircleCheckBig, 'Acknowledgement')
export const FundingReceipt = make(L.Receipt, 'FundingReceipt')
export const Board = make(L.LayoutGrid, 'Board')
export const DisplayProfile = make(L.SquareUserRound, 'DisplayProfile')
export const Profile = make(L.CircleUser, 'Profile')
export const Organization = make(L.Building2, 'Organization')
export const Location = make(L.MapPin, 'Location')
export const BadgeDefinition = make(L.Award, 'BadgeDefinition')
export const BadgeAward = make(L.Medal, 'BadgeAward')
export const BadgeResponse = make(L.MailCheck, 'BadgeResponse')
export const Like = make(L.Heart, 'Like')
export const Repost = make(L.Repeat2, 'Repost')
export const Follow = make(L.UserPlus, 'Follow')
export const EntityFollow = make(L.BellPlus, 'EntityFollow')
export const EvmLink = make(L.Link2, 'EvmLink')
export const Signature = make(L.Signature, 'Signature')
export const Lexicon = make(L.BookOpen, 'Lexicon')
export const Account = make(L.Users, 'Account')
export const Record = make(L.FileText, 'Record')
export const Calendar = make(L.CalendarRange, 'Calendar')
export const Clock = make(L.Clock, 'Clock')
export const Globe = make(L.Globe, 'Globe')
export const Languages = make(L.Languages, 'Languages')
export const Blob = make(L.File, 'Blob')
export const LinkIcon = make(L.Link, 'Link')
export const Warning = make(L.TriangleAlert, 'Warning')
export const Bell = make(L.Bell, 'Bell')
export const Chat = make(L.MessagesSquare, 'Chat')
export const Send = make(L.SendHorizontal, 'Send')
export const Pencil = make(L.Pencil, 'Pencil')
export const Trash = make(L.Trash2, 'Trash')
export const Download = make(L.Download, 'Download')
export const SignOut = make(L.LogOut, 'SignOut')
export const CircleX = make(L.CircleX, 'CircleX')
export const CircleCheck = make(L.CircleCheck, 'CircleCheck')
export const History = make(L.History, 'History')
export const Eye = make(L.Eye, 'Eye')
export const EyeOff = make(L.EyeOff, 'EyeOff')
export const At = make(L.AtSign, 'At')
export const Lock = make(L.Lock, 'Lock')
export const Upload = make(L.Upload, 'Upload')
export const Reply = make(L.MessageCircle, 'Reply')
export const More = make(L.Ellipsis, 'More')
export const Following = make(L.UserCheck, 'Following')
export const Home = make(L.House, 'Home')
export const Thread = make(L.CornerDownRight, 'Thread')
export const Inbox = make(L.Inbox, 'Inbox')
export const Minus = make(L.Minus, 'Minus')
export const Fit = make(L.Scan, 'Fit')
export const Expand = make(L.Maximize2, 'Expand')

export const TYPE_ICONS: Record<string, Icon> = {
  'org.hypercerts.claim.activity': ActivityClaim,
  'org.hypercerts.claim.contribution': Contribution,
  'org.hypercerts.claim.contributorInformation': ContributorInformation,
  'org.hypercerts.claim.rights': Rights,
  'org.hypercerts.collection': Collection,
  'org.hypercerts.entity.feature': Feature,
  'org.hypercerts.vocab.tag': VocabularyTag,
  'org.hypercerts.workscope.tag': WorkScope,
  'org.hypercerts.context.attachment': Attachment,
  'org.hypercerts.context.measurement': Measurement,
  'org.hypercerts.context.evaluation': Evaluation,
  'org.hypercerts.context.acknowledgement': Acknowledgement,
  'org.hypercerts.funding.receipt': FundingReceipt,
  'org.hyperboards.board': Board,
  'org.hyperboards.displayProfile': DisplayProfile,
  'app.certified.actor.profile': Profile,
  'app.certified.actor.organization': Organization,
  'app.certified.location': Location,
  'app.certified.badge.definition': BadgeDefinition,
  'app.certified.badge.award': BadgeAward,
  'app.certified.badge.response': BadgeResponse,
  'app.certified.feed.like': Like,
  'app.certified.feed.repost': Repost,
  'app.certified.graph.follow': Follow,
  'app.certified.graph.entityFollow': EntityFollow,
  'app.certified.link.evm': EvmLink,
  'app.certified.signature.proof': Signature,
}
export const typeIcon = (nsid: string): Icon => TYPE_ICONS[nsid] ?? Record
