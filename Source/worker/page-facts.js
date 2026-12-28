// The facts about a page that search engines read, written in the page as
// JSON-LD (schema.org). A blog post is described as an article with its author
// and the day it was published; the home page describes the site and its
// author; every other page is a plain web page.
import {
  SITE_ADDRESS,
  SITE_NAME,
  categoryName,
  sharePicturePath,
} from '../assets/scripts/site-pages.js';

const AUTHOR = {
  '@type': 'Person',
  '@id': SITE_ADDRESS + '/about#pasan',
  name: 'Pasan Ratnayake',
  url: SITE_ADDRESS + '/about',
  jobTitle: 'Software Engineer',
  email: 'pasan@dev.codeoni.com',
  sameAs: ['https://www.linkedin.com/in/pasanr/', 'https://github.com/codeonicom'],
};

const DEFAULT_PICTURE = SITE_ADDRESS + '/assets/og.jpg';

/*
 * The picture a link preview shows for a page. A blog post has a card with its
 * title on it, drawn by tools/share-pictures.mjs; every other page has the
 * site's own picture. A page can name a different one with "picture" in
 * site-pages.js.
 */
export function sharePicture(path, page) {
  if (page.picture) return SITE_ADDRESS + page.picture;
  if (page.posted) return SITE_ADDRESS + sharePicturePath(path);
  return DEFAULT_PICTURE;
}

export function pageFacts(path, page) {
  const address = SITE_ADDRESS + path;
  if (page.posted) {
    return {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: page.title,
      description: page.description,
      datePublished: page.posted,
      dateModified: page.updated || page.posted,
      url: address,
      mainEntityOfPage: address,
      image: sharePicture(path, page),
      articleSection: categoryName(page) || undefined,
      keywords: (page.tags || []).join(', '),
      author: AUTHOR,
      publisher: AUTHOR,
    };
  }
  if (path === '/') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          name: 'CodeOni',
          alternateName: SITE_NAME,
          url: SITE_ADDRESS + '/',
          description: page.description,
          author: AUTHOR,
        },
        AUTHOR,
      ],
    };
  }
  return {
    '@context': 'https://schema.org',
    '@type': path === '/about' ? 'ProfilePage' : 'WebPage',
    name: page.title,
    description: page.description,
    url: address,
    ...(path === '/about' ? { mainEntity: AUTHOR } : {}),
  };
}
