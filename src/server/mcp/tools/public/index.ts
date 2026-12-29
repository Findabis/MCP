import type { PublicMcpTool } from '@/server/mcp/registry';
import { findAppointments } from './appointments';
import { findArticles, getArticle } from './article';
import { findBrands } from './brands';
import { findProducts, findStrains } from './catalogue';
import { getClinicFees } from './clinicFees';
import { findClinics } from './clinics';
import { compareProviders } from './compare';
import { compareListings } from './compareListings';
import { findComparisons } from './comparisons';
import { findCreators, getCreator } from './creators';
import { findEvents, getEvent } from './events';
import { explainTopic } from './explain';
import { getDirectoryFacts } from './facts';
import { findGuides } from './findGuides';
import { howToJoin } from './join';
import { getBrand, getClinic, getPharmacy, getStrain } from './listing';
import { findPharmacies } from './pharmacies';
import { getProduct } from './product';
import { findProviderArticles, getProviderArticle } from './providerArticles';
import { searchAll } from './search';
import { getStatistics } from './statistics';
import { findSuppliers, getSupplier } from './suppliers';
import { getTravelRules } from './travel';
import { whatsNew } from './whatsNew';

/**
 * Everything a caller with no credential may use: a find_ and a get_ tool for
 * each kind (clinic, pharmacy, product, strain, brand, supplier, creator, article, a clinic's or
 * pharmacy's own article, event), then the tools that cross kinds (compare, the comparison pages, the fee guide, free
 * consultation times, search, facts, the statistics, what changed lately), then the travel guide and the explainers,
 * the guides and tools a person can open, and how to join. One predictable
 * name per job beats a `kind` argument a model has to fill in. The order is the /docs table's (summary.ts).
 */
export const publicTools: PublicMcpTool[] = [
    findClinics,
    getClinic,
    findPharmacies,
    getPharmacy,
    findProducts,
    getProduct,
    findStrains,
    getStrain,
    findBrands,
    getBrand,
    findSuppliers,
    getSupplier,
    findCreators,
    getCreator,
    findArticles,
    getArticle,
    findProviderArticles,
    getProviderArticle,
    findEvents,
    getEvent,
    compareProviders,
    compareListings,
    findComparisons,
    getClinicFees,
    findAppointments,
    searchAll,
    getDirectoryFacts,
    getStatistics,
    whatsNew,
    getTravelRules,
    explainTopic,
    findGuides,
    howToJoin,
];
