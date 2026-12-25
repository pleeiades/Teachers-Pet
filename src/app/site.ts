/**
 * The live site's address, such as "example.org". Fill it in once it's chosen. Every other address
 * counts as a test site and says so, because the same build is published to both.
 */
const LIVE_ADDRESS: string | null = null

export const isTestSite = () => location.hostname !== LIVE_ADDRESS
