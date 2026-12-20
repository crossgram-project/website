import { describe, expect, it } from 'vitest'
import { assetArchitecture, assetPlatform, buildCatalog, formatBytes, sources } from './release-utils.mjs'

describe('release catalog', () => {
  it('classifies common release assets', () => {
    expect(assetPlatform('Crossgram-Unigram-x64.msixbundle')).toBe('Windows')
    expect(assetPlatform('crossgram-mithka-linux-x64.tar.gz')).toBe('Linux')
    expect(assetArchitecture('telegram-arm64-qq.apk')).toBe('ARM64')
    expect(assetArchitecture('telegram-x-universal.apk')).toBe('Universal')
    expect(formatBytes(16 * 1024 * 1024)).toBe('16 MB')
  })

  it('splits the large Android release into client and brand variants', () => {
    const source = sources.find(item => item.repo.endsWith('crossgram-android'))
    const release = {
      tag_name: 'crossgram-29',
      assets: [
        { name: 'nagram-1240-arm64-qq-Nagram.apk', size: 1024, browser_download_url: 'https://example/nagram' },
        { name: 'telegram-release-11-arm64-discord-app.apk', size: 2048, browser_download_url: 'https://example/telegram' },
        { name: 'SHA256SUMS-nagram-arm64.txt', size: 99, browser_download_url: 'https://example/sums' },
      ],
    }
    const catalog = buildCatalog([{ source, release }], new Date('2026-07-31T00:00:00Z'))
    expect(catalog.clients.find(client => client.id === 'nagram').assets[0]).toMatchObject({ brand: 'qq', brandLabel: 'QQ', architecture: 'ARM64' })
    expect(catalog.clients.find(client => client.id === 'telegram').assets[0]).toMatchObject({ brand: 'discord' })
    expect(catalog.clients.flatMap(client => client.assets)).toHaveLength(2)
  })

  it('keeps unreleased client families visible without fake assets', () => {
    const source = sources.find(item => item.repo.endsWith('crossgram-desktop'))
    const catalog = buildCatalog([{ source, release: null }])
    expect(catalog.clients).toHaveLength(4)
    expect(catalog.clients.every(client => client.release === null && client.assets.length === 0)).toBe(true)
  })

  it('backfills missing desktop families and platforms from older releases', () => {
    const source = sources.find(item => item.repo.endsWith('crossgram-desktop'))
    const releases = [
      {
        tag_name: 'crossgram-331',
        assets: [
          { name: 'crossgram-ayugram-runtime-macos-v7.2.9.zip', size: 100, browser_download_url: 'https://example/331/ayu-mac' },
        ],
      },
      {
        tag_name: 'crossgram-308',
        assets: [
          { name: 'crossgram-tdesktop-runtime-macos-v7.4.2.zip', size: 200, browser_download_url: 'https://example/308/td-mac' },
          { name: 'crossgram-tdesktop-runtime-windows-100000308.upd', size: 50, browser_download_url: 'https://example/308/td-win-upd' },
        ],
      },
      {
        tag_name: 'crossgram-305',
        assets: [
          { name: 'crossgram-tdesktop-runtime-macos-v7.4.1.zip', size: 190, browser_download_url: 'https://example/305/td-mac' },
          { name: 'crossgram-tdesktop-runtime-windows-100000305.upd', size: 60, browser_download_url: 'https://example/305/td-win-upd' },
          { name: 'crossgram-tdesktop-runtime-windows-v7.4.1.zip', size: 300, browser_download_url: 'https://example/305/td-win-zip' },
          { name: 'crossgram-tdesktop-runtime-linux-v7.4.1.tar.xz', size: 400, browser_download_url: 'https://example/305/td-lin' },
          { name: 'crossgram-ayugram-runtime-macos-v7.2.8.zip', size: 90, browser_download_url: 'https://example/305/ayu-mac' },
          { name: 'crossgram-ayugram-runtime-windows-v7.2.9.zip', size: 250, browser_download_url: 'https://example/305/ayu-win' },
        ],
      },
    ]

    const catalog = buildCatalog([{ source, releases }], new Date('2026-12-20T00:00:00Z'))
    const tdesktop = catalog.clients.find(client => client.id === 'tdesktop')
    const ayugram = catalog.clients.find(client => client.id === 'ayugram')
    const materialgram = catalog.clients.find(client => client.id === 'materialgram')

    expect(tdesktop.release).toBe('crossgram-308')
    expect(tdesktop.assets.map(asset => [asset.name, asset.release])).toEqual([
      ['crossgram-tdesktop-runtime-linux-v7.4.1.tar.xz', 'crossgram-305'],
      ['crossgram-tdesktop-runtime-macos-v7.4.2.zip', 'crossgram-308'],
      ['crossgram-tdesktop-runtime-windows-100000305.upd', 'crossgram-305'],
      ['crossgram-tdesktop-runtime-windows-v7.4.1.zip', 'crossgram-305'],
    ])

    expect(ayugram.release).toBe('crossgram-331')
    expect(ayugram.assets.map(asset => [asset.name, asset.release])).toEqual([
      ['crossgram-ayugram-runtime-macos-v7.2.9.zip', 'crossgram-331'],
      ['crossgram-ayugram-runtime-windows-v7.2.9.zip', 'crossgram-305'],
    ])

    expect(materialgram.release).toBeNull()
    expect(materialgram.assets).toEqual([])
  })

  it('backfills missing Android families from older releases without mixing older builds of active families', () => {
    const source = sources.find(item => item.repo.endsWith('crossgram-android'))
    const releases = [
      {
        tag_name: 'crossgram-194',
        assets: [
          { name: 'telegram-release-11.4.2-arm64-qq-app.apk', size: 2048, browser_download_url: 'https://example/194/tg' },
        ],
      },
      {
        tag_name: 'crossgram-174',
        assets: [
          { name: 'telegram-release-11.4.1-arm64-qq-app.apk', size: 2000, browser_download_url: 'https://example/174/tg' },
          { name: 'nagram-1261-arm64-qq-Nagram.apk', size: 3000, browser_download_url: 'https://example/174/nagram' },
        ],
      },
    ]

    const catalog = buildCatalog([{ source, releases }])
    const telegram = catalog.clients.find(client => client.id === 'telegram')
    const nagram = catalog.clients.find(client => client.id === 'nagram')

    expect(telegram.release).toBe('crossgram-194')
    expect(telegram.assets).toHaveLength(1)
    expect(telegram.assets[0].release).toBe('crossgram-194')

    expect(nagram.release).toBe('crossgram-174')
    expect(nagram.assets).toHaveLength(1)
    expect(nagram.assets[0].release).toBe('crossgram-174')
  })

  it('skips asset-less releases for single-client repositories', () => {
    const source = sources.find(item => item.repo.endsWith('crossgram-unigram'))
    const releases = [
      {
        tag_name: 'crossgram-unigram-v0.1.6',
        assets: [{ name: 'SHA256SUMS.txt', size: 100, browser_download_url: 'https://example/sums' }],
      },
      {
        tag_name: 'crossgram-unigram-v0.1.5',
        assets: [{ name: 'Crossgram-Unigram-x64.msixbundle', size: 1024, browser_download_url: 'https://example/msix' }],
      },
    ]

    const catalog = buildCatalog([{ source, releases }])
    expect(catalog.clients[0].release).toBe('crossgram-unigram-v0.1.5')
    expect(catalog.clients[0].assets).toHaveLength(1)
    expect(catalog.clients[0].assets[0].release).toBe('crossgram-unigram-v0.1.5')
  })
})
