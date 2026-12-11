import { en } from '@payloadcms/translations/languages/en'
import { pt } from '@payloadcms/translations/languages/pt'
import { describe, expect, it, vi } from 'vitest'

import type { Payload } from '../index.js'

import { createLocalReq } from './createLocalReq.js'

describe('createLocalReq - URL construction', () => {
  const mockPayload = {
    config: {
      serverURL: undefined,
      i18n: {
        fallbackLanguage: 'en',
        supportedLanguages: { en: {} },
        translations: {},
      },
      localization: undefined,
    },
    logger: {
      error: vi.fn(),
    },
  } as unknown as Payload

  it('should use req.url when provided and serverURL is undefined', async () => {
    const req = {
      url: 'http://example.com/api/test',
    }

    const result = await createLocalReq({ req }, mockPayload)

    expect(result.url).toBe('http://example.com/api/test')
    expect(mockPayload.logger.error).not.toHaveBeenCalled()
  })

  it('should use serverURL when req.url is not provided', async () => {
    const payloadWithServerURL = {
      config: {
        serverURL: 'http://configured-server.com',
        i18n: {
          fallbackLanguage: 'en',
          supportedLanguages: { en: {} },
          translations: {},
        },
        localization: undefined,
      },
      logger: {
        error: vi.fn(),
      },
    } as unknown as Payload

    const req = {}

    const result = await createLocalReq({ req, urlSuffix: '/api' }, payloadWithServerURL)

    expect(result.url).toContain('http://configured-server.com/api')
    expect(payloadWithServerURL.logger.error).not.toHaveBeenCalled()
  })

  it('should prioritize req.url over serverURL', async () => {
    const payloadWithServerURL = {
      config: {
        serverURL: 'http://configured-server.com',
        i18n: {
          fallbackLanguage: 'en',
          supportedLanguages: { en: {} },
          translations: {},
        },
        localization: undefined,
      },
      logger: {
        error: vi.fn(),
      },
    } as unknown as Payload

    const req = {
      url: 'http://actual-request.com/api/test',
    }

    const result = await createLocalReq({ req }, payloadWithServerURL)

    expect(result.url).toBe('http://actual-request.com/api/test')
    expect(payloadWithServerURL.logger.error).not.toHaveBeenCalled()
  })

  it('should fall back to localhost when neither req.url nor serverURL provided', async () => {
    const req = {}

    const result = await createLocalReq({ req }, mockPayload)

    expect(result.url).toBe('http://localhost/')
    expect(mockPayload.logger.error).not.toHaveBeenCalled()
  })

  it('should append urlSuffix to serverURL when used', async () => {
    const payloadWithServerURL = {
      config: {
        serverURL: 'http://configured-server.com',
        i18n: {
          fallbackLanguage: 'en',
          supportedLanguages: { en: {} },
          translations: {},
        },
        localization: undefined,
      },
      logger: {
        error: vi.fn(),
      },
    } as unknown as Payload

    const req = {}

    const result = await createLocalReq({ req, urlSuffix: '/api/preview' }, payloadWithServerURL)

    expect(result.url).toContain('/api/preview')
    expect(payloadWithServerURL.logger.error).not.toHaveBeenCalled()
  })

  it('should append urlSuffix to fallback URL when neither req.url nor serverURL provided', async () => {
    const req = {}

    const result = await createLocalReq({ req, urlSuffix: '/api/test' }, mockPayload)

    expect(result.url).toBe('http://localhost/api/test')
    expect(mockPayload.logger.error).not.toHaveBeenCalled()
  })
})

describe('createLocalReq - the request language', () => {
  const payloadWithLanguages = (resolveLanguage?: unknown) =>
    ({
      config: {
        cookiePrefix: 'payload',
        serverURL: undefined,
        i18n: {
          fallbackLanguage: 'en',
          resolveLanguage,
          supportedLanguages: { en, pt },
          translations: {},
        },
        localization: undefined,
      },
      logger: { error: vi.fn() },
    }) as unknown as Payload

  it('speaks the fallback language with no headers', async () => {
    const result = await createLocalReq({}, payloadWithLanguages())
    expect(result.i18n.language).toBe('en')
  })

  it('speaks the Accept-Language of the headers it was handed', async () => {
    const headers = new Headers({ 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8' })
    const result = await createLocalReq({ req: { headers } }, payloadWithLanguages())
    expect(result.i18n.language).toBe('pt')
    expect(result.t('error:notAllowedToPerformAction')).toBe(
      pt.translations.error.notAllowedToPerformAction,
    )
  })

  it('prefers the language cookie over Accept-Language', async () => {
    const headers = new Headers({ 'Accept-Language': 'en', Cookie: 'payload-lng=pt' })
    const result = await createLocalReq({ req: { headers } }, payloadWithLanguages())
    expect(result.i18n.language).toBe('pt')
  })

  it("asks the config's resolveLanguage when it has one", async () => {
    const resolveLanguage = vi.fn(() => 'pt')
    const headers = new Headers({ 'Accept-Language': 'en' })
    const result = await createLocalReq({ req: { headers } }, payloadWithLanguages(resolveLanguage))
    expect(resolveLanguage).toHaveBeenCalled()
    expect(result.i18n.language).toBe('pt')
  })

  it('keeps an i18n it was handed', async () => {
    const headers = new Headers({ 'Accept-Language': 'pt' })
    const enI18n = (await createLocalReq({}, payloadWithLanguages())).i18n
    const result = await createLocalReq({ req: { headers, i18n: enI18n } }, payloadWithLanguages())
    expect(result.i18n.language).toBe('en')
  })

  it('falls back for a language the config does not support', async () => {
    const headers = new Headers({ 'Accept-Language': 'fr' })
    const result = await createLocalReq({ req: { headers } }, payloadWithLanguages())
    expect(result.i18n.language).toBe('en')
  })
})
