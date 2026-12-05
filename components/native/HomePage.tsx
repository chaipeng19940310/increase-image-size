import {renderCopy} from './renderCopy';
import type {NativeRouteProps} from './registry';
import {SiteHeader,SiteFooter} from '../site/SiteChrome';
import {Container,Section} from '../Layout';
import ImageTool from './ImageTool';
import {imageWords} from '@/lib/ui-strings';
export default function HomePage({config,route,content}:NativeRouteProps){return <><SiteHeader config={config} currentPath={route.path}/><main id="main"><Container><div className="intro"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></div><ImageTool t={imageWords}/>{content.sections.map(s=><Section key={s.id} id={s.id} title={s.title} lead={s.body}/>)}<a href="#tool" className="button">{imageWords.start}</a></Container></main><SiteFooter config={config}/></>}
