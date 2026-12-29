import { DeployConfig } from 'wikiploy';

/**
 * Add config.
 * @param {Array} configs DeployConfig array.
 * @param {String} site Domian of a MW site.
 */
export function addConfig(configs, site, isRelease = false) {
	let deploymentName = isRelease ? 'MediaWiki:Gadget-revcopy-tools-' : '~/revcopy-tools-';
	configs.push(new DeployConfig({
		src: 'dist/core.js',
		dst: `${deploymentName}core.js`,
		site,
		nowiki: false,
	}));
}
export function addConfigRelease(configs, site) {
	addConfig(configs, site, true);
}
