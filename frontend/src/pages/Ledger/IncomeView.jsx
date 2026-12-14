import React, { useState, useEffect } from 'react';
import { Search, ChevronRight, ChevronLeft, X, Wallet, ArrowDownCircle, ArrowUpCircle, Database, FileText, Banknote, Landmark, PiggyBank, Briefcase, Car, Coins, AlertCircle } from 'lucide-react';
import IncomeOverviewChart from './IncomeOverviewChart';

const formatCurrency = (value) => `₹${Math.round(Number(value || 0)).toLocaleString("en-IN")}`;

const SummaryCard = ({ icon: Icon, title, value, subtext, valueColor = "text-slate-900", iconColor, iconBg, extraClass = "bg-white border-slate-200 shadow-sm" }) => (
  <div className={`rounded-xl border p-4 sm:p-4.5 transition-shadow flex flex-col justify-center h-full min-h-[96px] sm:min-h-[104px] min-w-0 w-full ${extraClass}`}>
    <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
      <div className={`flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
        <Icon className={`h-5 w-5 sm:h-6 sm:w-6 ${iconColor}`} strokeWidth={2} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[12px] sm:text-[13px] font-semibold text-slate-500 leading-snug truncate" title={title}>{title}</p>
        <p 
          className={`mt-0.5 sm:mt-1 text-base sm:text-lg lg:text-xl font-bold tracking-tight truncate leading-tight ${valueColor}`}
          title={value}
        >
          {value}
        </p>
        {subtext && <p className="text-[11px] sm:text-[12px] font-medium text-slate-400 mt-0.5 leading-snug truncate" title={subtext}>{subtext}</p>}
      </div>
    </div>
  </div>
);

import { isDateInRange, formatDate, formatDateTime } from '../../utils/dateUtils';
import DateRangeFilter from '../../components/DateRangeFilter';
import { UPDATE_EVENT_NAME } from '../../utils/guarantorReferralStorage';
import { getEligibleIncomeTransactions, calculateTotalInflow } from '../../utils/incomeCalculations';
import { nameMatches } from "../../utils/nameSearch";
import useRestorableState from '../../hooks/useRestorableState';

const IncomeView = ({ data }) => {
  const [search, setSearch] = useRestorableState('IncomeView.search', '');
  const [dateFilter, setDateFilter] = useRestorableState('IncomeView.dateFilter', 'All Time');
  const [customStart, setCustomStart] = useRestorableState('IncomeView.customStart', '');
  const [customEnd, setCustomEnd] = useRestorableState('IncomeView.customEnd', '');
  const [typeFilter, setTypeFilter] = useRestorableState('IncomeView.typeFilter', 'All');
  const [entityFilter, setEntityFilter] = useRestorableState('IncomeView.entityFilter', 'All'); // 'All' | 'Customer' | 'Investor'
  const [selectedCustomerId, setSelectedCustomerId] = useRestorableState('IncomeView.selectedCustomerId', 'All');
  const [selectedInvestorId, setSelectedInvestorId] = useRestorableState('IncomeView.selectedInvestorId', 'All');
  const [currentPage, setCurrentPage] = useRestorableState('IncomeView.currentPage', 1);
  const [viewTransaction, setViewTransaction] = useState(null);
  const [, setRefreshCount] = useState(0);

  useEffect(() => {
    const handleStorage = () => setRefreshCount((c) => c + 1);
    window.addEventListener("storage", handleStorage);
    window.addEventListener(UPDATE_EVENT_NAME, handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(UPDATE_EVENT_NAME, handleStorage);
    };
  }, []);

  // Loaded from the API by the Ledger page.
  const { incomeData: rawIncomeData, payments, customers, investors } = data;

  // Retrieve eligible income/inflow transactions (collections, manual/recorded income, and investor capital; excluding opening balance)
  const allIncome = getEligibleIncomeTransactions(rawIncomeData, payments, investors, customers);

  const filteredIncome = allIncome.filter(inc => {
    if (!isDateInRange(inc.date, dateFilter, customStart, customEnd)) return false;
    if (typeFilter !== 'All' && inc.type !== typeFilter) return false;

    // Entity Filter: Customer / Investor
    if (entityFilter === 'Customer') {
      if (inc.source !== 'collection' && !inc.customerId) return false;
      if (selectedCustomerId !== 'All' && inc.customerId !== selectedCustomerId) return false;
    } else if (entityFilter === 'Investor') {
      if (inc.source !== 'investor' && inc.type !== 'Investment' && !inc.investorId) return false;
      if (selectedInvestorId !== 'All' && inc.investorId !== selectedInvestorId) return false;
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      const matchesSearch =
        nameMatches(inc.customerName, q) ||
        nameMatches(inc.investorName, q) ||
        inc.remarks?.toLowerCase().includes(q) ||
        inc.id?.toLowerCase().includes(q) ||
        inc.loanId?.toLowerCase().includes(q) ||
        inc.type?.toLowerCase().includes(q);
      if (!matchesSearch) return false;
    }
    return true;
  });

  // KPI Calculations
  const principalRecovered = filteredIncome
    .filter(i => i.source === 'collection' && i.principal !== null)
    .reduce((sum, i) => sum + (i.principal || 0), 0);

  const interestEarned = filteredIncome
    .filter(i => i.source === 'collection' && i.interest !== null)
    .reduce((sum, i) => sum + (i.interest || 0), 0);

  const totalInvestmentCapital = filteredIncome
    .filter(i => i.source === 'investor' || i.type === 'Investment')
    .reduce((sum, i) => sum + i.displayAmount, 0);

  const chitInvestmentTotal = filteredIncome
    .filter(i => i.type === 'Chit Investment')
    .reduce((sum, i) => sum + i.displayAmount, 0);

  const docChargeTotal = filteredIncome
    .filter(i => i.type === 'Document Charge')
    .reduce((sum, i) => sum + i.displayAmount, 0);

  const vehicleSaleTotal = filteredIncome
    .filter(i => i.type === 'Vehicle Sale' || i.isVehicleSale)
    .reduce((sum, i) => sum + i.displayAmount, 0);

  const penaltyTotal = filteredIncome
    .filter(i => i.type === 'Penalty')
    .reduce((sum, i) => sum + i.displayAmount, 0);

  const totalInflow = filteredIncome.reduce((sum, i) => sum + Number(i.displayAmount || 0), 0);

  const isFilterActive =
    dateFilter !== 'All Time' ||
    typeFilter !== 'All' ||
    entityFilter !== 'All' ||
    selectedCustomerId !== 'All' ||
    selectedInvestorId !== 'All' ||
    search.trim() !== '';

  const handleResetFilters = () => {
    setSearch('');
    setDateFilter('All Time');
    setCustomStart('');
    setCustomEnd('');
    setTypeFilter('All');
    setEntityFilter('All');
    setSelectedCustomerId('All');
    setSelectedInvestorId('All');
    setCurrentPage(1);
  };

  // Income Breakdown Chart Data: shows distinct sources without combining capital with interest
  const breakdownMap = filteredIncome.reduce((acc, inc) => {
    let key = inc.type || 'Other';
    if (inc.type === 'Investment') {
      key = 'Investor Capital';
    } else if (inc.type === 'Penalty') {
      key = 'Penalty Income';
    }
    acc[key] = (acc[key] || 0) + inc.displayAmount;
    return acc;
  }, {});

  const incomeBreakdownData = Object.keys(breakdownMap)
    .map(name => ({ name, value: breakdownMap[name] }))
    .sort((a, b) => b.value - a.value);

  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(filteredIncome.length / PAGE_SIZE));
  const paginatedIncome = filteredIncome.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const getTypeBadgeStyle = (type) => {
    switch (type) {
      case 'Vehicle Sale': return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'Collection': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Penalty': return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Investment': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Chit Investment': return 'bg-teal-50 text-teal-700 border-teal-200';
      case 'Document Charge': return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Service Income': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Commission': return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      default: return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'Vehicle Sale': return Car;
      case 'Collection': return Wallet;
      case 'Penalty': return Coins;
      case 'Investment': return Landmark;
      case 'Chit Investment': return PiggyBank;
      case 'Document Charge': return FileText;
      default: return Banknote;
    }
  };

  const getTypeIconBg = (type) => {
    switch (type) {
      case 'Collection': return 'bg-blue-100';
      case 'Penalty': return 'bg-amber-100';
      case 'Investment': return 'bg-purple-100';
      case 'Chit Investment': return 'bg-teal-100';
      case 'Document Charge': return 'bg-amber-100';
      default: return 'bg-emerald-100';
    }
  };

  const getTypeIconColor = (type) => {
    switch (type) {
      case 'Collection': return 'text-blue-600';
      case 'Penalty': return 'text-amber-700';
      case 'Investment': return 'text-purple-600';
      case 'Chit Investment': return 'text-teal-600';
      case 'Document Charge': return 'text-amber-600';
      default: return 'text-emerald-600';
    }
  };



  return (
    <div className="flex flex-col mt-6 space-y-6 w-full min-w-0 max-w-full">

      {/* KPI GRID */}
      <div className="grid grid-cols-1 min-[500px]:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 w-full min-w-0">
        <SummaryCard
          icon={Database}
          title="Principal Recovered"
          value={formatCurrency(principalRecovered)}
          subtext="From Collections"
          iconColor="text-blue-600"
          iconBg="bg-blue-100"
          extraClass="bg-white border-slate-200 shadow-sm"
        />
        <SummaryCard
          icon={ArrowDownCircle}
          title="Interest Earned"
          value={formatCurrency(interestEarned)}
          subtext="From Collections"
          valueColor="text-emerald-700"
          iconColor="text-emerald-600"
          iconBg="bg-emerald-100"
          extraClass="bg-white border-slate-200 shadow-sm"
        />
        <SummaryCard
          icon={Landmark}
          title="Investor Capital"
          value={formatCurrency(totalInvestmentCapital)}
          subtext="Deposits & Re-investments"
          iconColor="text-purple-600"
          iconBg="bg-purple-100"
          extraClass="bg-white border-slate-200 shadow-sm"
        />
        <SummaryCard
          icon={PiggyBank}
          title="Chit Investment"
          value={formatCurrency(chitInvestmentTotal)}
          subtext="Chit Fund Capital"
          iconColor="text-teal-600"
          iconBg="bg-teal-100"
          extraClass="bg-white border-slate-200 shadow-sm"
        />
        <SummaryCard
          icon={FileText}
          title="Document Charges"
          value={formatCurrency(docChargeTotal)}
          subtext="Collected upfront"
          iconColor="text-amber-600"
          iconBg="bg-amber-100"
          extraClass="bg-white border-slate-200 shadow-sm"
        />
        <SummaryCard
          icon={Car}
          title="Vehicle Sales"
          value={formatCurrency(vehicleSaleTotal)}
          subtext="Vehicle Liquidation"
          iconColor="text-emerald-700"
          iconBg="bg-emerald-100"
          extraClass="bg-white border-slate-200 shadow-sm"
        />
        <SummaryCard
          icon={Coins}
          title="Penalty Income"
          value={formatCurrency(penaltyTotal)}
          subtext="Overdue Penalties"
          iconColor="text-amber-700"
          iconBg="bg-amber-100"
          extraClass="bg-white border-slate-200 shadow-sm"
        />
        <SummaryCard
          icon={ArrowUpCircle}
          title="Total Inflow"
          value={formatCurrency(totalInflow)}
          subtext="All Collections & Inflow"
          valueColor="text-[#006052]"
          iconColor="text-[#006052]"
          iconBg="bg-[#e5f0ef]"
          extraClass="bg-emerald-50/50 border-emerald-200 shadow-sm"
        />
      </div>

      {/* SEARCH AND FILTERS TOOLBAR */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 sm:gap-3 w-full min-w-0">
        <div className="relative flex-1 min-w-[200px] w-full">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            placeholder="Search Customer, Investor, ID, Remarks..."
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-4 text-[13px] font-medium outline-none transition-colors hover:border-[#006052] focus:border-[#006052] focus:ring-1 focus:ring-[#006052] shadow-sm placeholder:text-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Date Filter (Monthly, Today, All Time, Custom, etc.) */}
          <DateRangeFilter
            dateFilter={dateFilter}
            setDateFilter={(val) => { setDateFilter(val); setCurrentPage(1); }}
            customStart={customStart}
            setCustomStart={setCustomStart}
            customEnd={customEnd}
            setCustomEnd={setCustomEnd}
          />

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={e => { setTypeFilter(e.target.value); setCurrentPage(1); }}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-[13px] font-semibold text-slate-700 outline-none hover:border-[#006052] focus:border-[#006052] focus:ring-1 focus:ring-[#006052] shadow-sm shrink-0"
          >
            <option value="All">All Types</option>
            <option value="Penalty">Penalty Income</option>
            <option value="Vehicle Sale">Vehicle Sale</option>
            <option value="Investment">Investor Capital</option>
            <option value="Collection">EMI Collection</option>
            <option value="Chit Investment">Chit Investment</option>
            <option value="Document Charge">Document Charge</option>
            <option value="Service Income">Service Income</option>
            <option value="Other Income">Other Income</option>
            <option value="Commission">Commission</option>
            <option value="Other">Other</option>
          </select>

          {/* Entity Filter (All, Customer, Investor) */}
          <select
            value={entityFilter}
            onChange={e => {
              setEntityFilter(e.target.value);
              setSelectedCustomerId('All');
              setSelectedInvestorId('All');
              setCurrentPage(1);
            }}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-[13px] font-semibold text-slate-700 outline-none hover:border-[#006052] focus:border-[#006052] focus:ring-1 focus:ring-[#006052] shadow-sm shrink-0"
          >
            <option value="All">All Parties</option>
            <option value="Customer">Customer Collections</option>
            <option value="Investor">Investor Capital</option>
          </select>

          {/* Conditional Customer Dropdown */}
          {entityFilter === 'Customer' && (
            <select
              value={selectedCustomerId}
              onChange={e => { setSelectedCustomerId(e.target.value); setCurrentPage(1); }}
              className="h-9 rounded-lg border border-blue-300 bg-blue-50/50 px-3 text-[13px] font-semibold text-blue-900 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-sm max-w-full sm:max-w-[180px] shrink-0"
            >
              <option value="All">All Customers</option>
              {customers.map(c => (
                <option key={c.customerId || c.loanId} value={c.customerId}>
                  {c.customer?.name || c.name || c.customerId}
                </option>
              ))}
            </select>
          )}

          {/* Conditional Investor Dropdown */}
          {entityFilter === 'Investor' && (
            <select
              value={selectedInvestorId}
              onChange={e => { setSelectedInvestorId(e.target.value); setCurrentPage(1); }}
              className="h-9 rounded-lg border border-purple-300 bg-purple-50/50 px-3 text-[13px] font-semibold text-purple-900 outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 shadow-sm max-w-full sm:max-w-[180px] shrink-0"
            >
              <option value="All">All Investors</option>
              {investors.map(inv => (
                <option key={inv.id} value={inv.id}>
                  {inv.name} ({inv.id})
                </option>
              ))}
            </select>
          )}

          {isFilterActive && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="h-9 px-3 text-[13px] font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-300 hover:border-slate-400 rounded-lg shadow-sm transition-colors flex items-center gap-1.5 shrink-0"
              title="Reset all filters"
            >
              <X className="h-3.5 w-3.5 text-slate-400" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* TABLE SECTION */}
      <div className="flex flex-col lg:flex-row gap-6 w-full min-w-0 items-start">
        <div className="w-full lg:w-[60%] min-w-0 flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto w-full min-w-0" style={{ WebkitOverflowScrolling: 'touch' }}>
            <table className="w-full min-w-[560px] sm:min-w-[600px] text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50/90 backdrop-blur-sm z-10 shadow-[0_1px_0_0_#e2e8f0]">
                <tr>
                  <th className="px-3.5 sm:px-5 py-3.5 text-left text-[11px] sm:text-[13px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap w-[110px]">Date</th>
                  <th className="px-3 sm:px-5 py-3.5 text-left text-[11px] sm:text-[13px] font-bold uppercase tracking-wider text-slate-500 min-w-[180px]">Description</th>
                  <th className="px-3 sm:px-5 py-3.5 text-left text-[11px] sm:text-[13px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap w-[110px]">Amount</th>
                  <th className="px-3 sm:px-5 py-3.5 text-left text-[11px] sm:text-[13px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap w-[125px]">Type</th>
                  <th className="px-2 sm:px-4 py-3.5 text-center text-[11px] sm:text-[13px] font-bold uppercase tracking-wider text-slate-500 w-[45px]"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedIncome.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="h-40 text-center text-[15px] text-slate-500">
                      No income recorded
                      <p className="text-[13px] font-normal mt-1">No income transactions found for the selected filters.</p>
                    </td>
                  </tr>
                ) : paginatedIncome.map(inc => {
                  const Icon = getTypeIcon(inc.type);
                  return (
                    <tr key={inc.id} className="hover:bg-slate-50/50 transition-colors group cursor-pointer" onClick={() => setViewTransaction(inc)}>
                      <td className="px-3.5 sm:px-5 py-3.5 whitespace-nowrap">
                        <p className="font-semibold text-[13px] sm:text-[14px] text-slate-800">
                          {formatDate(inc.date)}
                        </p>
                      </td>
                      <td className="px-3 sm:px-5 py-3.5">
                        <div className="flex items-start gap-2.5 sm:gap-3">
                          <div className={`mt-0.5 flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full ${getTypeIconBg(inc.type)}`}>
                            <Icon className={`h-4 w-4 ${getTypeIconColor(inc.type)}`} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[13px] sm:text-[14px] text-slate-800 truncate" title={
                              inc.type === 'Collection'
                                ? `${inc.customerName} – EMI Collection`
                                : inc.type === 'Penalty'
                                ? `${inc.customerName} – Penalty Income`
                                : inc.type === 'Investment'
                                ? `${inc.investorName} – ${inc.subType || 'Capital Deposit'}`
                                : inc.type === 'Chit Investment'
                                ? 'Chit Investment'
                                : inc.type === 'Document Charge'
                                ? `Document Charge – ${inc.customerName || 'Customer'}`
                                : inc.remarks || inc.type
                            }>
                              {inc.type === 'Collection'
                                ? `${inc.customerName} – EMI Collection`
                                : inc.type === 'Penalty'
                                ? `${inc.customerName} – Penalty Income`
                                : inc.type === 'Investment'
                                ? `${inc.investorName} – ${inc.subType || 'Capital Deposit'}`
                                : inc.type === 'Chit Investment'
                                ? 'Chit Investment'
                                : inc.type === 'Document Charge'
                                ? `Document Charge – ${inc.customerName || 'Customer'}`
                                : inc.remarks || inc.type}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 sm:px-5 py-3.5 whitespace-nowrap">
                        <span className="font-bold text-[13px] sm:text-[14px] text-emerald-600">{formatCurrency(inc.displayAmount)}</span>
                      </td>
                      <td className="px-3 sm:px-5 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider whitespace-nowrap border ${getTypeBadgeStyle(inc.type)}`}>
                          {inc.type}
                        </span>
                      </td>
                      <td className="px-2 sm:px-4 py-3.5 text-center whitespace-nowrap">
                        <button className="p-1 sm:p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors opacity-100 sm:opacity-80 sm:hover:opacity-100">
                          <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {filteredIncome.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 bg-white px-4 sm:px-6 py-3.5">
              <p className="text-[12px] sm:text-[13px] font-medium text-slate-500 text-center sm:text-left">
                Showing <span className="font-bold text-slate-700">{(currentPage - 1) * PAGE_SIZE + 1}</span> to <span className="font-bold text-slate-700">{Math.min(currentPage * PAGE_SIZE, filteredIncome.length)}</span> of <span className="font-bold text-slate-700">{filteredIncome.length}</span> results
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-slate-600 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="sr-only">Previous</span>
                </button>
                <div className="flex h-8 min-w-[32px] items-center justify-center rounded-lg bg-emerald-50 px-3 text-[13px] font-bold text-[#006B52]">
                  {currentPage}
                </div>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-slate-600 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-4 w-4" />
                  <span className="sr-only">Next</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* INCOME OVERVIEW CHART */}
        <div className="w-full lg:w-[40%] min-w-0 flex flex-col">
          <IncomeOverviewChart data={incomeBreakdownData} total={totalInflow} />
        </div>
      </div>

      {/* View Modal */}
      {viewTransaction && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4">
          <div className="w-full max-w-[460px] max-h-[90vh] rounded-2xl bg-white shadow-2xl flex flex-col relative overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 bg-slate-50/80 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`p-2 rounded-lg shrink-0 ${getTypeIconBg(viewTransaction.type)}`}>
                  {(() => {
                    const Icon = getTypeIcon(viewTransaction.type);
                    return <Icon className={`h-4 w-4 ${getTypeIconColor(viewTransaction.type)}`} />;
                  })()}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm sm:text-base text-slate-900 truncate">
                    {viewTransaction.type === 'Collection' ? 'Collection Breakdown' : (viewTransaction.type === 'Investment' ? 'Investment Details' : 'Income Details')}
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">Transaction ID: {viewTransaction.id}</p>
                </div>
              </div>
              <button onClick={() => setViewTransaction(null)} className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto max-h-[75vh]">
              {viewTransaction.type === 'Collection' ? (
                <div className="space-y-4">
                  {/* Summary Breakdown Card */}
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Collection Allocation Breakdown</p>
                    <div className="flex justify-between items-center pb-2 border-b border-slate-200/60">
                      <span className="text-[13px] font-semibold text-slate-700">Total Collection Amount</span>
                      <span className="text-[16px] font-black text-emerald-700">{formatCurrency(viewTransaction.amount)}</span>
                    </div>
                    <div className="flex justify-between items-center pb-2 border-b border-slate-200/60">
                      <span className="text-[13px] font-medium text-slate-600">Principal Recovered</span>
                      <span className="text-[14px] font-bold text-blue-700">
                        {viewTransaction.hasBreakdown ? formatCurrency(viewTransaction.principal) : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-[13px] font-medium text-slate-600">Interest Earned</span>
                      <span className="text-[14px] font-bold text-emerald-700">
                        {viewTransaction.hasBreakdown ? formatCurrency(viewTransaction.interest) : 'Unavailable'}
                      </span>
                    </div>
                  </div>

                  {/* Metadata fields */}
                  <div className="space-y-2.5 pt-1 text-[13px]">
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Customer Name</span>
                      <span className="font-bold text-slate-900">{viewTransaction.customerName}</span>
                    </div>
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Loan ID</span>
                      <span className="font-bold text-slate-900">{viewTransaction.loanId}</span>
                    </div>
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Collection Date</span>
                      <span className="font-bold text-slate-900">
                        {formatDateTime(viewTransaction.date, viewTransaction)}
                      </span>
                    </div>
                    {viewTransaction.frequency && (
                      <div className="flex justify-between items-center py-1 border-b border-slate-100">
                        <span className="font-medium text-slate-500">Payment Frequency</span>
                        <span className="font-bold text-slate-900">{viewTransaction.frequency}</span>
                      </div>
                    )}
                    {viewTransaction.installmentRef && (
                      <div className="flex justify-between items-center py-1 border-b border-slate-100">
                        <span className="font-medium text-slate-500">Installment Reference</span>
                        <span className="font-bold text-slate-900">{viewTransaction.installmentRef}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Payment Mode</span>
                      <span className="font-bold text-slate-900">{viewTransaction.mode}</span>
                    </div>
                    {viewTransaction.paymentRef && (
                      <div className="flex justify-between items-center py-1 border-b border-slate-100">
                        <span className="font-medium text-slate-500">Transaction ID</span>
                        <span className="font-bold text-slate-900 break-all text-right">{viewTransaction.paymentRef}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center py-1">
                      <span className="font-medium text-slate-500">Remarks</span>
                      <span className="font-bold text-slate-900">{viewTransaction.remarks || 'EMI Collection'}</span>
                    </div>
                  </div>
                </div>
              ) : viewTransaction.type === 'Investment' ? (
                <div className="space-y-3.5 text-[13px]">
                  <div className="rounded-xl border border-purple-200/70 bg-purple-50/40 p-4 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-purple-700">Investor Capital Entry</p>
                    <div className="flex justify-between items-center">
                      <span className="text-[13px] font-semibold text-slate-700">Investment Capital</span>
                      <span className="text-[16px] font-black text-purple-700">{formatCurrency(viewTransaction.amount)}</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Classified as investor capital, separate from business revenue.</p>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Investor Name</span>
                    <span className="font-bold text-slate-900">{viewTransaction.investorName}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Transaction Type</span>
                    <span className="font-bold text-slate-900">{viewTransaction.subType}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Date</span>
                    <span className="font-bold text-slate-900">{formatDateTime(viewTransaction.date, viewTransaction)}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Payment Mode</span>
                    <span className="font-bold text-slate-900">{viewTransaction.mode}</span>
                  </div>
                  {viewTransaction.paymentRef && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Transaction ID</span>
                      <span className="font-bold text-slate-900 break-all text-right">{viewTransaction.paymentRef}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center py-1">
                    <span className="font-medium text-slate-500">Remarks</span>
                    <span className="font-bold text-slate-900">{viewTransaction.remarks || 'Investment Deposit'}</span>
                  </div>
                </div>
              ) : viewTransaction.type === 'Vehicle Sale' || viewTransaction.isVehicleSale ? (
                <div className="space-y-3.5 text-[13px]">
                  <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-4 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Vehicle Sale Inflow</p>
                    <div className="flex justify-between items-center">
                      <span className="text-[13px] font-semibold text-slate-700">Sale Amount</span>
                      <span className="text-[16px] font-black text-emerald-700">{formatCurrency(viewTransaction.amount)}</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Recorded as business sale income from liquidated vehicle.</p>
                  </div>
                  {(viewTransaction.regNo || viewTransaction.vehicleRegNo) && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Vehicle Reg No</span>
                      <span className="font-bold text-slate-900">{viewTransaction.regNo || viewTransaction.vehicleRegNo}</span>
                    </div>
                  )}
                  {viewTransaction.customerName && viewTransaction.customerName !== '—' && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Customer Name</span>
                      <span className="font-bold text-slate-900">{viewTransaction.customerName}</span>
                    </div>
                  )}
                  {viewTransaction.loanId && viewTransaction.loanId !== '—' && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Loan ID</span>
                      <span className="font-mono font-bold text-[#006052]">{viewTransaction.loanId}</span>
                    </div>
                  )}
                  {viewTransaction.buyerName && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Buyer</span>
                      <span className="font-bold text-slate-900">{viewTransaction.buyerName} {viewTransaction.buyerPhone ? `(${viewTransaction.buyerPhone})` : ''}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Sale Date</span>
                    <span className="font-bold text-slate-900">{formatDateTime(viewTransaction.date, viewTransaction)}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Payment Mode</span>
                    <span className="font-bold text-slate-900">{viewTransaction.mode || 'Cash'}</span>
                  </div>
                  {viewTransaction.paymentRef && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Transaction ID</span>
                      <span className="font-bold text-slate-900 break-all text-right">{viewTransaction.paymentRef}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center py-1">
                    <span className="font-medium text-slate-500">Description</span>
                    <span className="font-bold text-slate-900">{viewTransaction.remarks || `Vehicle Sale – ${viewTransaction.regNo || ''}`}</span>
                  </div>
                </div>
              ) : viewTransaction.type === 'Penalty' ? (
                <div className="space-y-3.5 text-[13px]">
                  <div className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-4 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Penalty Income Inflow</p>
                    <div className="flex justify-between items-center">
                      <span className="text-[13px] font-semibold text-slate-700">Collected Penalty</span>
                      <span className="text-[16px] font-black text-amber-700">{formatCurrency(viewTransaction.amount)}</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Tracked separately from principal and interest collections.</p>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Customer Name</span>
                    <span className="font-bold text-slate-900">{viewTransaction.customerName}</span>
                  </div>
                  {viewTransaction.customerId && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Customer ID</span>
                      <span className="font-bold text-slate-900">{viewTransaction.customerId}</span>
                    </div>
                  )}
                  {viewTransaction.loanId && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Loan ID</span>
                      <span className="font-mono font-bold text-[#006052]">{viewTransaction.loanId}</span>
                    </div>
                  )}
                  {viewTransaction.installmentNumber && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Installment Reference</span>
                      <span className="font-bold text-slate-900">{`Installment #${viewTransaction.installmentNumber ?? ''}`}</span>
                    </div>
                  )}
                  {viewTransaction.penaltyType && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Penalty Rule</span>
                      <span className="font-bold text-slate-900">{`${viewTransaction.penaltyType ?? ''} (${viewTransaction.gracePeriod ?? 0} grace days)`}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Collection Date</span>
                    <span className="font-bold text-slate-900">{formatDateTime(viewTransaction.date, viewTransaction)}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Payment Mode</span>
                    <span className="font-bold text-slate-900">{viewTransaction.mode || 'Cash'}</span>
                  </div>
                  {viewTransaction.paymentRef && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Transaction ID</span>
                      <span className="font-bold text-slate-900 break-all text-right">{viewTransaction.paymentRef}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center py-1">
                    <span className="font-medium text-slate-500">Remarks</span>
                    <span className="font-bold text-slate-900">{viewTransaction.remarks || 'Penalty Income'}</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5 text-[13px]">
                  <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-4 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Income Entry</p>
                    <div className="flex justify-between items-center">
                      <span className="text-[13px] font-semibold text-slate-700">Recorded Amount</span>
                      <span className="text-[16px] font-black text-emerald-700">{formatCurrency(viewTransaction.amount)}</span>
                    </div>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Income Type</span>
                    <span className="font-bold text-slate-900">{viewTransaction.type}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Date</span>
                    <span className="font-bold text-slate-900">{formatDateTime(viewTransaction.date, viewTransaction)}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="font-medium text-slate-500">Payment Mode</span>
                    <span className="font-bold text-slate-900">{viewTransaction.mode}</span>
                  </div>
                  {viewTransaction.paymentRef && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-100">
                      <span className="font-medium text-slate-500">Transaction ID</span>
                      <span className="font-bold text-slate-900 break-all text-right">{viewTransaction.paymentRef}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center py-1">
                    <span className="font-medium text-slate-500">Remarks</span>
                    <span className="font-bold text-slate-900">{viewTransaction.remarks || 'None'}</span>
                  </div>
                </div>
              )}
            </div>
            <div className="p-4 border-t border-slate-100 bg-slate-50/80 flex justify-end">
              <button onClick={() => setViewTransaction(null)} className="px-5 py-2 text-[13px] font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors shadow-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IncomeView;
