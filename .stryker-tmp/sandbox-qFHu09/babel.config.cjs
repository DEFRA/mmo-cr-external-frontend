// @ts-nocheck
// Only the browser bundle needs Babel. StrykerJS ships Babel 8 and reads this file while it
// instruments the source, which fails with preset-env 7, so Stryker runs get an empty config.
module.exports = process.env.STRYKER_RUN
  ? {}
  : {
      presets: [
        [
          '@babel/preset-env',
          {
            browserslistEnv: 'javascripts',
            bugfixes: true,
            loose: true,
            modules: true
          }
        ]
      ]
    }
