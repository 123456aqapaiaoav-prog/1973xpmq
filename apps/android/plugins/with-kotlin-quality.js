const { withGradleProperties } = require('@expo/config-plugins')

/**
 * Keep generated Android projects on Kotlin's official code style even though
 * the native project directory is recreated on every prebuild.
 */
module.exports = function withKotlinQuality(config) {
  return withGradleProperties(config, config => {
    const properties = config.modResults
    const existing = properties.find(item => item.type === 'property' && item.key === 'kotlin.code.style')
    if (existing) existing.value = 'official'
    else properties.push({ type: 'property', key: 'kotlin.code.style', value: 'official' })
    return config
  })
}
