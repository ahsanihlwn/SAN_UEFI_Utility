import { defineConfig } from 'vitepress'

const base = process.env.DOCS_BASE || '/'

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const FOLDER_SVG =
  '<svg class="san-tree-ico san-tree-ico-dir" viewBox="0 0 16 16" aria-hidden="true">' +
  '<path fill="currentColor" d="M1.75 2.5A1.75 1.75 0 0 0 0 4.25v8.5C0 13.716.784 14.5 1.75 14.5h12.5A1.75 1.75 0 0 0 16 12.75v-6.5A1.75 1.75 0 0 0 14.25 4.5H7.5a.25.25 0 0 1-.2-.1l-.9-1.2C6.07 2.76 5.55 2.5 5 2.5H1.75Z"/>' +
  '</svg>'

const FILE_SVG =
  '<svg class="san-tree-ico san-tree-ico-file" viewBox="0 0 16 16" aria-hidden="true">' +
  '<path fill="currentColor" d="M2 1.75C2 .784 2.784 0 3.75 0h5.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 12.25 16h-8.5A1.75 1.75 0 0 1 2 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25V6h-2.75A1.75 1.75 0 0 1 8 4.25V1.5Z"/>' +
  '</svg>'

function extClass(name) {
  const low = name.toLowerCase()
  if (low.endsWith('.sancfg') || low.endsWith('.toml') || low.endsWith('.json')) return 'ext-cfg'
  if (low.endsWith('.asl') || low.endsWith('.aml') || low.endsWith('.inf')) return 'ext-acpi'
  if (low.endsWith('.efi') || low.endsWith('.bin') || low.endsWith('.img') || low.endsWith('.simg')) return 'ext-bin'
  if (low.endsWith('.py') || low.endsWith('.ps1') || low.endsWith('.sh')) return 'ext-script'
  if (low.endsWith('.md')) return 'ext-doc'
  return 'ext-plain'
}

function renderFolderTreeHtml(rawContent) {
  const lines = rawContent.replace(/\r\n/g, '\n').split('\n')
  const rows = []

  for (const rawLine of lines) {
    if (!rawLine.trim()) {
      rows.push('<div class="san-tree-spacer" aria-hidden="true"></div>')
      continue
    }

    const m = rawLine.match(/^([│├└─\s]*)(.*)$/)
    const prefix = m ? m[1] : ''
    const rest = (m ? m[2] : rawLine).trim()

    if (!rest) {
      rows.push('<div class="san-tree-spacer" aria-hidden="true"></div>')
      continue
    }

    let label = rest
    let comment = ''
    const cIdx = rest.indexOf('#')
    if (cIdx >= 0) {
      label = rest.slice(0, cIdx).trim()
      comment = rest.slice(cIdx + 1).trim()
    }

    const hasBranch = /[├└]/.test(prefix)
    const depth = hasBranch
      ? Math.max(1, Math.round(prefix.length / 4))
      : prefix.length > 0
        ? Math.max(1, Math.round(prefix.length / 4))
        : 0

    const isDir = label.endsWith('/') || label.includes('/{')
    const icon = isDir ? FOLDER_SVG : FILE_SVG
    const cls = isDir ? 'is-dir' : `is-file ${extClass(label)}`

    let rails = ''
    for (let d = 0; d < depth; d++) {
      rails += '<span class="san-tree-rail" aria-hidden="true"></span>'
    }

    const descHtml = comment
      ? `<span class="san-tree-desc">${escapeHtml(comment)}</span>`
      : ''

    rows.push(
      `<div class="san-tree-row ${cls}" data-depth="${depth}">` +
        `<span class="san-tree-node">${rails}${icon}<code class="san-tree-name">${escapeHtml(label)}</code></span>` +
        descHtml +
      '</div>'
    )
  }

  return `<div class="san-tree" role="tree" aria-label="Directory structure">${rows.join('')}</div>\n`
}

function sanDiagramsPlugin(md) {
  const defaultFence =
    md.renderer.rules.fence ||
    function (tokens, idx, options, _env, self) {
      return self.renderToken(tokens, idx, options)
    }

  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    const info = (token.info || '').trim().toLowerCase()
    if (info === 'tree') {
      return renderFolderTreeHtml(token.content)
    }
    if (info === 'mermaid') {
      const encoded = encodeURIComponent(token.content.trim())
      return `<ClientOnly><SanMermaid id="san-mmd-${idx}" code="${encoded}" /></ClientOnly>\n`
    }
    return defaultFence(tokens, idx, options, env, self)
  }
}

export default defineConfig({
  lang: 'en-US',
  title: 'SAN UEFI I',
  titleTemplate: ':title | SAN UEFI I — MediaTek ARM64 UEFI & Windows 11 ARM',
  description:
    'SAN UEFI I (Generation I by RennsProject) — Open-source ARM64 UEFI firmware, ACPI, native ARM Mali-G57 DirectX driver, and Windows 11 ARM64 / Linux porting guide for MediaTek devices (Helio G99 / MT6789). A dedicated MediaTek alternative to Qualcomm-focused Windows on ARM projects.',
  base,
  cleanUrls: false,
  lastUpdated: true,

  sitemap: {
    hostname: 'https://ahsanihlwn.github.io/SAN_UEFI_Utility/'
  },

  head: [
    ['meta', { name: 'theme-color', content: '#3eaf7c' }],
    ['meta', { name: 'robots', content: 'index, follow' }],
    ['meta', { name: 'author', content: 'RennsProject' }],
    [
      'meta',
      {
        name: 'keywords',
        content:
          'SAN UEFI, SAN UEFI I, Windows 11 ARM MediaTek, Windows 11 ARM64 MediaTek, MediaTek UEFI, MT6789 Windows 11, Helio G99 Windows 11 ARM64, Renegade Project MediaTek alternative, Windows on ARM MediaTek, ARM64 EDK2 MediaTek, Mali-G57 Windows ARM64 driver, Linux ARM64 MediaTek UEFI'
      }
    ],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'SAN UEFI I Documentation' }],
    ['meta', { property: 'og:title', content: 'SAN UEFI I — MediaTek ARM64 UEFI & Windows 11 ARM64 Guide' }],
    [
      'meta',
      {
        property: 'og:description',
        content:
          'Open-source ARM64 UEFI firmware (SAN UEFI, Generation I) for MediaTek devices: declarative Device Trees, modular ACPI, full native Mali-G57 DirectX driver, and Windows 11 ARM64 / Linux deployment.'
      }
    ],
    ['meta', { property: 'og:url', content: 'https://ahsanihlwn.github.io/SAN_UEFI_Utility/' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:title', content: 'SAN UEFI I — MediaTek ARM64 UEFI & Windows 11 ARM64' }],
    [
      'meta',
      {
        name: 'twitter:description',
        content:
          'Dedicated MediaTek ARM64 UEFI firmware & Windows 11 ARM64 porting ecosystem (Helio G99 / MT6789 and MediaTek ARMv8-A boards).'
      }
    ],
    [
      'script',
      { type: 'application/ld+json' },
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'SAN UEFI I',
        alternateName: ['SAN UEFI', 'SAN UEFI Generation I', 'RennsProject SAN UEFI I'],
        applicationCategory: 'SystemApplication',
        operatingSystem: 'UEFI, Windows 11 ARM64, Linux ARM64',
        url: 'https://ahsanihlwn.github.io/SAN_UEFI_Utility/',
        codeRepository: 'https://github.com/ahsanihlwn/SAN_UEFI',
        license: 'https://opensource.org/licenses/BSDplusPatent',
        description:
          'Open-source ARM64 UEFI firmware platform (Generation I) dedicated to MediaTek ARMv8-A devices, enabling Windows 11 ARM64 and Linux ARM64 booting with modular ACPI, native Mali-G57 DirectX graphics, and zero Windows kernel patching.'
      })
    ],
    ['link', { rel: 'icon', type: 'image/png', href: `${base}favicon.png` }]
  ],

  markdown: {
    lineNumbers: false,
    headers: {
      level: [2, 3]
    },
    config: (md) => {
      md.use(sanDiagramsPlugin)
    }
  },

  vite: {
    optimizeDeps: {
      include: ['mermaid']
    }
  },

  themeConfig: {
    logo: {
      light: '/logo-light.png',
      dark: '/logo-dark.png',
      alt: 'SAN UEFI I'
    },
    siteTitle: 'SAN UEFI I',

    nav: [
      { text: 'Get Started', link: '/01-getting-started/what-is-san-i' },
      { text: 'vs Renegade & WoA', link: '/01-getting-started/what-is-san-i#how-san-uefi-i-compares-to-renegade-project-and-other-arm64-uefi-projects' },
      { text: 'Prerequisites', link: '/01-getting-started/prerequisites' },
      { text: 'Build a Device Tree', link: '/03-building-device-tree/device-tree-anatomy' }
    ],

    search: {
      provider: 'local',
      options: {
        detailedView: true
      }
    },

    outline: {
      level: [2, 3],
      label: 'On this page'
    },

    sidebar: [
      {
        text: '1. Getting Started',
        collapsed: false,
        items: [
          { text: 'What is SAN UEFI I?', link: '/01-getting-started/what-is-san-i' },
          { text: 'Prerequisites', link: '/01-getting-started/prerequisites' },
          { text: 'Hardware Limitations', link: '/01-getting-started/hardware-limitations' },
          { text: 'Mandatory Backups & Safety', link: '/01-getting-started/backup-and-safety' }
        ]
      },
      {
        text: '2. Gathering Hardware Info',
        collapsed: false,
        items: [
          { text: 'Extracting Stock Firmware & DTB', link: '/02-gathering-hardware-info/extracting-stock-firmware' },
          { text: 'Reading the DTB & Memory Map', link: '/02-gathering-hardware-info/reading-dtb-and-memory-map' },
          { text: 'Identifying Real Controllers', link: '/02-gathering-hardware-info/identifying-controllers' },
          { text: 'Boot Chain, EL2 & SMP', link: '/02-gathering-hardware-info/boot-chain-el2-and-smp' }
        ]
      },
      {
        text: '3. Building Your Device Tree',
        collapsed: false,
        items: [
          { text: 'Device Tree Anatomy', link: '/03-building-device-tree/device-tree-anatomy' },
          { text: 'Configuring board.sancfg', link: '/03-building-device-tree/configuring-board-sancfg' },
          { text: 'Creating a SoC Profile', link: '/03-building-device-tree/creating-soc-profile' },
          { text: 'Writing the Memory Map', link: '/03-building-device-tree/memory-map-guide' },
          { text: 'Display, Framebuffer & GOP', link: '/03-building-device-tree/display-and-gop-guide' },
          { text: 'BootShim & Android boot.img', link: '/03-building-device-tree/bootshim-and-bootimg' },
          { text: 'EFI Modules & LIFO Ordering', link: '/03-building-device-tree/efi-modules-and-lifo' }
        ]
      },
      {
        text: '4. ACPI & Windows Drivers',
        collapsed: false,
        items: [
          { text: 'ARM64 ACPI Fundamentals', link: '/04-acpi-and-drivers/acpi-fundamentals' },
          { text: 'Writing Modular SSDTs', link: '/04-acpi-and-drivers/writing-modular-ssdt' },
          { text: 'Windows Driver Architecture', link: '/04-acpi-and-drivers/windows-driver-architecture' },
          { text: 'Packaging & Signing Drivers', link: '/04-acpi-and-drivers/winpe-driver-manifest' },
          { text: 'UEFI Secure Boot & TPM 2.0', link: '/04-acpi-and-drivers/secure-boot-and-tpm2' }
        ]
      },
      {
        text: '5. Building, Auditing & First Boot',
        collapsed: false,
        items: [
          { text: 'Build Environment Setup', link: '/05-building-and-testing/build-environment-setup' },
          { text: 'Compiling SAN_UEFI', link: '/05-building-and-testing/compiling-san-uefi' },
          { text: 'Offline Audits & QEMU Testing', link: '/05-building-and-testing/offline-audits-and-qemu' },
          { text: 'First Boot & Serial/USB Debug', link: '/05-building-and-testing/first-boot-and-serial-debug' }
        ]
      },
      {
        text: '6. Deploying Windows & Linux',
        collapsed: false,
        items: [
          { text: 'Nested GPT Storage Layout', link: '/06-deploying-os/storage-layout-nested-gpt' },
          { text: 'Deploy via Virtual Disk (UMS)', link: '/06-deploying-os/deploy-virtual-disk-ums' },
          { text: 'Deploy via Fastboot Sparse', link: '/06-deploying-os/deploy-fastboot-sparse' },
          { text: 'Test Mode & Offline Cert Trust', link: '/06-deploying-os/test-mode-and-driver-signing' },
          { text: 'Booting Linux & Other OSes', link: '/06-deploying-os/booting-linux-and-other-os' }
        ]
      },
      {
        text: '7. Troubleshooting & Reference',
        collapsed: false,
        items: [
          { text: 'Troubleshooting Boot & Firmware', link: '/07-troubleshooting-and-reference/troubleshooting-boot' },
          { text: 'Troubleshooting Storage & USB', link: '/07-troubleshooting-and-reference/troubleshooting-storage-usb' },
          { text: 'Troubleshooting Windows BSODs', link: '/07-troubleshooting-and-reference/troubleshooting-windows-bsod' },
          { text: 'Glossary', link: '/07-troubleshooting-and-reference/glossary' },
          { text: 'Device Tree Release Checklist', link: '/07-troubleshooting-and-reference/porting-checklist' }
        ]
      },
      {
        text: '8. Officially Supported SoCs',
        collapsed: false,
        items: [
          { text: 'MediaTek MT6789', link: '/08-supported-socs/mt6789' }
        ]
      }
    ],

    socialLinks: [
      { icon: 'github', link: 'https://github.com/ahsanihlwn/SAN_UEFI_Utility' }
    ],

    docFooter: {
      prev: 'Previous Page',
      next: 'Next Page'
    },

    footer: {
      message: 'SAN UEFI I Documentation (by RennsProject) — Built on TianoCore EDK II principles. Dedicated to MediaTek ARM64 SoCs.',
      copyright: 'RennsProject · SAN UEFI I'
    }
  }
})
