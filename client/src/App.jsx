import React, { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline, Tooltip, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Search, Bus, MapPin, Navigation, IndianRupee, X, ChevronDown, Loader2, Info, ArrowLeft, ExternalLink, Phone, User, Printer, CheckCircle, CreditCard, ChevronUp, Lock, LogOut, FileText, Map as MapIcon, GraduationCap, Hash, Calendar, ArrowRight, Plus, Route, Trash2, Edit, Save, Maximize2, Minimize2, Key, Wallet, Users, RefreshCw, Armchair, History, Download, Eye } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

// --- 1. CONFIGURATION ---
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost/BusApi/bus_api.php'; 
const STUDENT_API_URL = import.meta.env.VITE_STUDENT_API_URL || 'http://localhost/BusApi/student_api.php';
const STAFF_API_URL = import.meta.env.VITE_STAFF_API_URL || 'http://localhost/BusApi/staff_api.php';
const PAYMENT_API_URL = import.meta.env.VITE_PAYMENT_API_URL || 'http://localhost/BusApi/payment_api.php';
const LOGIN_API_URL = import.meta.env.VITE_LOGIN_API_URL || 'http://localhost/BusApi/login.php';

// --- GLOBAL STATIC UTILITIES ---
const BUS_COLORS = {
  '1': '#ef4444', '3': '#3b82f6', '4': '#10b981', '7': '#f59e0b', '10': '#8b5cf6',
  '11': '#06b6d4', '13': '#ec4899', '14': '#6366f1', '15': '#14b8a6', '16': '#a855f7',
  '18': '#84cc16', '19': '#eab308', '20': '#f97316', '21': '#0ea5e9', '22': '#d946ef',
  '23': '#be123c', '24': '#64748b',
  'default': '#333333'
};

const COLLEGE_COORDS = [8.5724, 76.8660];
const INITIAL_STOPS = []; 

// --- 2. MAP UTILITIES ---
const createBusIcon = (color) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="2" class="w-full h-full drop-shadow-md"><path d="M12 0c-4.418 0-8 3.582-8 8 0 5.25 8 16 8 16s8-10.75 8-16c0-4.418-3.582-8-8-8z"/><circle cx="12" cy="8" r="3" fill="white"/></svg>`;
  return L.divIcon({ className: 'custom-bus-icon', html: svg, iconSize: [40, 40], iconAnchor: [20, 40], popupAnchor: [0, -40] });
};

// --- 3. HELPERS ---
function RouteLines({ activeRoute, busStops }) {
  const lines = useMemo(() => {
    const routesToShow = activeRoute ? [activeRoute] : Object.keys(BUS_COLORS);
    return routesToShow.map(routeId => {
      let unvisitedStops = busStops.filter(s => s.route === routeId);
      if (unvisitedStops.length === 0) return null;
      let currentPosition = COLLEGE_COORDS; 
      const orderedPath = [COLLEGE_COORDS]; 
      
      while (unvisitedStops.length > 0) {
          let nearestIndex = -1;
          let minDistance = Infinity;
          unvisitedStops.forEach((stop, index) => {
              const lat = parseFloat(stop.lat);
              const lng = parseFloat(stop.lng);
              if(isNaN(lat) || isNaN(lng)) return; 

              const dist = Math.sqrt(Math.pow(lat - currentPosition[0], 2) + Math.pow(lng - currentPosition[1], 2));
              if (dist < minDistance) { minDistance = dist; nearestIndex = index; }
          });
          if (nearestIndex !== -1) {
              const nearestStop = unvisitedStops[nearestIndex];
              const nextPoint = [parseFloat(nearestStop.lat), parseFloat(nearestStop.lng)];
              orderedPath.push(nextPoint);
              currentPosition = nextPoint;
              unvisitedStops.splice(nearestIndex, 1);
          } else { break; }
      }
      return <Polyline key={routeId} positions={orderedPath} pathOptions={{ color: BUS_COLORS[routeId] || BUS_COLORS['default'], weight: activeRoute === routeId ? 5 : 3, opacity: activeRoute === routeId ? 1 : 0.6, dashArray: activeRoute === routeId ? null : '5, 10' }} />;
    });
  }, [activeRoute, busStops]);
  return <>{lines}</>;
}

function MapUpdater({ center }) {
  const map = useMap();
  useEffect(() => { 
      if (center && Array.isArray(center) && center.length === 2 && !isNaN(center[0]) && !isNaN(center[1])) {
          map.setView(center, 14); 
          map.invalidateSize();
      }
  }, [center, map]);
  return null;
}

function MapClickHandler({ onMapClick }) {
    useMapEvents({ click: () => { onMapClick(); } });
    return null;
}

// --- 4. ADMIN SEAT MANAGER ---
const AdminSeatManager = ({ onBack }) => {
    const [routes, setRoutes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editRoute, setEditRoute] = useState(null);
    const [editData, setEditData] = useState({ capacity: '', manual: '' });

    const fetchRoutes = async () => {
        try {
            const res = await fetch(API_BASE_URL);
            const data = await res.json();
            if (data.success) {
                const uniqueRoutes = {};
                data.data.forEach(stop => {
                    if (!uniqueRoutes[stop.route]) {
                        const cap = parseInt(stop.capacity) || 0;
                        const man = parseInt(stop.manual_seats) || 0;
                        const online = parseInt(stop.online_booked) || 0;
                        uniqueRoutes[stop.route] = {
                            route: stop.route,
                            capacity: cap,
                            manual: man,
                            online: online,
                            available: cap - (man + online) 
                        };
                    }
                });
                setRoutes(Object.values(uniqueRoutes).sort((a,b) => parseInt(a.route) - parseInt(b.route)));
            }
        } catch (e) { console.error(e); }
        setLoading(false);
    };

    useEffect(() => { fetchRoutes(); }, []);

    const handleUpdate = async (e) => {
        e.preventDefault();
        try {
            const res = await fetch(API_BASE_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    action: 'update_seats', 
                    route_no: editRoute.route, 
                    capacity: editData.capacity,
                    manual_seats: editData.manual 
                })
            });
            const result = await res.json();
            if (result.success) {
                alert("Seats Updated Successfully!");
                setEditRoute(null);
                fetchRoutes();
            } else { alert(result.message); }
        } catch (e) { alert("Network Error"); }
    };

    return (
        <div className="h-screen bg-slate-50 flex flex-col">
            <div className="bg-white border-b border-gray-200 p-4 flex items-center gap-4 shadow-sm flex-none z-20">
                <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full text-slate-600"><ArrowLeft size={20}/></button>
                <h1 className="font-bold text-xl text-slate-800">Manage Seats</h1>
            </div>
            <div className="flex-1 overflow-y-auto p-8">
                <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-slate-500 font-bold border-b">
                            <tr>
                                <th className="px-6 py-4">Route</th>
                                <th className="px-6 py-4 text-center">Total Cap</th>
                                <th className="px-6 py-4 text-center">Online Paid</th>
                                <th className="px-6 py-4 text-center">Offline/Manual</th>
                                <th className="px-6 py-4 text-center">Available</th>
                                <th className="px-6 py-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {routes.map(r => (
                                <tr key={r.route} className="hover:bg-slate-50">
                                    <td className="px-6 py-4 font-bold text-slate-900">Route {r.route}</td>
                                    <td className="px-6 py-4 text-center font-mono text-base">{r.capacity}</td>
                                    <td className="px-6 py-4 text-center text-blue-600 font-bold">{r.online}</td>
                                    <td className="px-6 py-4 text-center text-purple-600 font-bold">{r.manual}</td>
                                    <td className={`px-6 py-4 text-center font-bold text-lg ${r.available > 0 ? 'text-emerald-600' : 'text-red-500'}`}>{r.available}</td>
                                    <td className="px-6 py-4 text-right">
                                        <button onClick={() => { setEditRoute(r); setEditData({ capacity: r.capacity, manual: r.manual }); }} className="text-blue-600 hover:bg-blue-50 p-2 rounded"><Edit size={16}/></button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            {editRoute && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl">
                        <h3 className="font-bold text-lg mb-4">Edit Seats: Route {editRoute.route}</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase">Total Bus Capacity</label>
                                <input type="number" className="w-full p-3 border rounded-lg font-bold text-lg mt-1" value={editData.capacity} onChange={e => setEditData({...editData, capacity: e.target.value})} />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase">Manual / Reserved Seats</label>
                                <input type="number" className="w-full p-3 border rounded-lg font-bold text-lg mt-1" value={editData.manual} onChange={e => setEditData({...editData, manual: e.target.value})} />
                                <p className="text-xs text-gray-400 mt-1">Use this to decrease available seats manually.</p>
                            </div>
                        </div>
                        <div className="flex gap-3 mt-6">
                            <button onClick={() => setEditRoute(null)} className="flex-1 py-3 text-slate-500 font-bold">Cancel</button>
                            <button onClick={handleUpdate} className="flex-1 bg-blue-600 text-white rounded-lg font-bold">Save Changes</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// --- 5. ADMIN STUDENT MANAGER ---
const AdminStudentManager = ({ onBack }) => {
    const [students, setStudents] = useState([]);
    const [isEditing, setIsEditing] = useState(false);
    const [editId, setEditId] = useState(null);
    const [formData, setFormData] = useState({ username: '', password: '', full_name: '', phone: '', assigned_route: '' });
    const [isLoading, setIsLoading] = useState(false);

    const fetchStudents = async () => {
        try {
            const res = await fetch(STUDENT_API_URL);
            const data = await res.json();
            if (data.success) setStudents(data.data);
        } catch (err) { console.error(err); }
    };
    useEffect(() => { fetchStudents(); }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        const payload = isEditing ? { action: 'update', id: editId, ...formData } : { action: 'create', ...formData };
        try {
            const res = await fetch(STUDENT_API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await res.json();
            if (result.success) { alert("Success!"); resetForm(); fetchStudents(); } else { alert(result.message); }
        } catch (err) { alert("Network Error"); }
        setIsLoading(false);
    };

    const resetForm = () => { setIsEditing(false); setEditId(null); setFormData({ username: '', password: '', full_name: '', phone: '', assigned_route: '' }); };
    const handleStartEdit = (s) => { setIsEditing(true); setEditId(s.id); setFormData({ username: s.username, password: '', full_name: s.full_name, phone: s.phone || '', assigned_route: s.assigned_route || '' }); };
    const handleDelete = async (id) => { if(!window.confirm("Delete?")) return; await fetch(STUDENT_API_URL, { method: 'POST', body: JSON.stringify({ action: 'delete', id }) }); fetchStudents(); };
    const handleResetPassword = async (id, name) => { const p = prompt(`New Password for ${name}:`); if (!p) return; await fetch(STUDENT_API_URL, { method: 'POST', body: JSON.stringify({ action: 'reset_password', id, new_password: p }) }); alert("Password Reset"); };

    return (
        <div className="h-screen bg-slate-50 flex flex-col">
            <div className="bg-white border-b border-gray-200 p-4 flex items-center gap-4 shadow-sm flex-none z-20"><button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full text-slate-600"><ArrowLeft size={20}/></button><h1 className="font-bold text-xl text-slate-800">Manage Students</h1></div>
            <div className="flex-1 overflow-y-auto p-4 md:p-8"><div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-gray-200 h-fit">
                    <h2 className="font-bold text-lg mb-4 flex items-center gap-2">{isEditing ? <Edit size={20}/> : <Plus size={20}/>} {isEditing ? 'Edit Student' : 'Add Student'}</h2>
                    <form onSubmit={handleSubmit} className="space-y-3">
                        <div><label className="text-xs font-bold text-slate-500">ID</label><input required disabled={isEditing} className="w-full p-2 border rounded" value={formData.username} onChange={e=>setFormData({...formData, username: e.target.value})} /></div>
                        {!isEditing && <div><label className="text-xs font-bold text-slate-500">Password</label><input required className="w-full p-2 border rounded" value={formData.password} onChange={e=>setFormData({...formData, password: e.target.value})} /></div>}
                        <div><label className="text-xs font-bold text-slate-500">Name</label><input required className="w-full p-2 border rounded" value={formData.full_name} onChange={e=>setFormData({...formData, full_name: e.target.value})} /></div>
                        <div><label className="text-xs font-bold text-slate-500">Phone</label><input className="w-full p-2 border rounded" value={formData.phone} onChange={e=>setFormData({...formData, phone: e.target.value})} /></div>
                        <div><label className="text-xs font-bold text-slate-500">Route</label><input className="w-full p-2 border rounded" value={formData.assigned_route} onChange={e=>setFormData({...formData, assigned_route: e.target.value})} /></div>
                        <button disabled={isLoading} className="w-full bg-slate-900 text-white py-3 rounded-lg font-bold mt-2">{isLoading ? '...' : (isEditing ? 'Update' : 'Create')}</button>
                    </form>
                </div>
                <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="p-4 border-b bg-slate-50 font-bold">Students ({students.length})</div>
                    <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b"><tr><th className="px-6 py-3">ID</th><th className="px-6 py-3">Name</th><th className="px-6 py-3">Route</th><th className="px-6 py-3 text-center">Actions</th></tr></thead><tbody className="divide-y divide-gray-100">{students.map(s => (<tr key={s.id} className="hover:bg-slate-50"><td className="px-6 py-4 font-bold">{s.username}</td><td className="px-6 py-4">{s.full_name}<br/><span className="text-xs text-slate-400">{s.phone}</span></td><td className="px-6 py-4">{s.assigned_route || '-'}</td><td className="px-6 py-4 flex justify-center gap-2"><button onClick={()=>handleStartEdit(s)} className="text-blue-600 p-2"><Edit size={16}/></button><button onClick={()=>handleResetPassword(s.id, s.full_name)} className="text-amber-500 p-2"><Key size={16}/></button><button onClick={()=>handleDelete(s.id)} className="text-red-500 p-2"><Trash2 size={16}/></button></td></tr>))}</tbody></table></div>
                </div>
            </div></div>
        </div>
    );
};

// --- 6. SHARED PAGES ---
const StopDetailsPage = ({ stop, busStops, onBack, onPayment }) => {
    const [isMapExpanded, setIsMapExpanded] = useState(false);
    return (
        <div className="w-full h-screen bg-slate-50 flex flex-col relative z-[2000]">
            <div className="bg-white p-4 shadow-sm border-b border-gray-200 flex items-center gap-4 flex-none z-30">
                <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-slate-600"><ArrowLeft size={24} /></button>
                <div><h1 className="font-bold text-xl text-slate-800">Stop Details</h1><p className="text-xs text-slate-500">Route {stop.route} • {stop.name}</p></div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
                <div className={`relative bg-white rounded-2xl shadow-md border border-gray-200 overflow-hidden transition-all duration-300 ${isMapExpanded ? 'fixed inset-0 z-[5000] rounded-none border-none' : 'h-64 w-full'}`}>
                    <MapContainer center={[stop.lat, stop.lng]} zoom={14} zoomControl={false} style={{height: '100%', width: '100%'}}>
                        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                        <RouteLines activeRoute={stop.route} busStops={busStops} />
                        <Marker position={COLLEGE_COORDS} icon={createBusIcon('#1e293b')}><Popup>MEC College</Popup></Marker>
                        <Marker position={[stop.lat, stop.lng]} icon={createBusIcon('#000000')}><Tooltip direction="top" offset={[0, -45]} opacity={1} permanent><span className="font-bold text-xs">{stop.name}</span></Tooltip></Marker>
                        <MapUpdater center={[stop.lat, stop.lng]} />
                    </MapContainer>
                    <button onClick={() => setIsMapExpanded(!isMapExpanded)} className="absolute top-4 right-4 bg-white p-2 rounded-lg shadow-lg z-[1000] text-slate-700 hover:bg-gray-50 transition">{isMapExpanded ? <Minimize2 size={24}/> : <Maximize2 size={24}/>}</button>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
                    <div className="flex justify-between items-start mb-4">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2"><Info size={20} className="text-blue-500"/> Route Information</h2>
                        <div className={`px-3 py-1 rounded-full text-xs font-bold ${stop.available > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                            {stop.available > 0 ? `${stop.available} Seats Left` : 'BUS FULL'}
                        </div>
                    </div>
                    <div className="space-y-4">
                        <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg"><span className="text-slate-500 text-sm">Stop Name</span><span className="font-bold text-slate-800">{stop.name}</span></div>
                        <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg"><span className="text-slate-500 text-sm">Bus Route</span><span className="font-bold text-white px-2 py-1 rounded text-xs" style={{backgroundColor: BUS_COLORS[stop.route]}}>No {stop.route}</span></div>
                        <div className="flex justify-between items-center p-3 bg-emerald-50 border border-emerald-100 rounded-lg"><span className="text-emerald-700 text-sm font-medium">Annual Fee</span><span className="font-bold text-xl text-emerald-700">₹{(stop.fee || 0).toLocaleString()}</span></div>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
                      <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2"><User size={20} className="text-purple-500"/> Personnel</h2>
                      <div className="space-y-3">
                        <div className="flex items-center gap-4">
                            <div className="bg-purple-100 p-2 rounded-full text-purple-600"><Phone size={18}/></div>
                            <div>
                                <p className="text-xs text-slate-400 uppercase font-bold">Bus Driver</p>
                                <p className="font-medium text-slate-800">{stop.driver_name || 'Not Assigned'}</p>
                                <p className="text-sm text-slate-500 font-mono">{stop.driver_phone || 'No Contact'}</p>
                            </div>
                        </div>
                        <div className="h-px bg-gray-100 w-full"></div>
                        <div className="flex items-center gap-4">
                            <div className="bg-blue-100 p-2 rounded-full text-blue-600"><User size={18}/></div>
                            <div>
                                <p className="text-xs text-slate-400 uppercase font-bold">Coordinator</p>
                                <p className="font-medium text-slate-800">{stop.admin_name || 'Not Assigned'}</p>
                                <p className="text-sm text-slate-500 font-mono">{stop.admin_phone || 'No Contact'}</p>
                            </div>
                        </div>
                      </div>
                </div>

                <button 
                    onClick={() => onPayment(stop)} 
                    disabled={stop.available <= 0}
                    className={`w-full py-4 rounded-xl font-bold text-lg shadow-lg transition-transform active:scale-[0.98] flex items-center justify-center gap-2 ${stop.available > 0 ? 'bg-slate-900 text-white hover:bg-slate-800' : 'bg-gray-300 text-gray-500 cursor-not-allowed'}`}
                >
                    {stop.available > 0 ? <>Proceed to Payment <ArrowRight size={20}/></> : 'SEATS FULL'}
                </button>
            </div>
        </div>
    );
};

// --- UPDATED: GatewayPage (CRASH FIX: NULL CHECKS & UNDEFINED VARIABLE) ---
const GatewayPage = ({ stop, user, onBack, onHome, onPaymentSuccess, existingReceipt }) => {
  const [paymentMode, setPaymentMode] = useState(existingReceipt ? 'receipt' : 'payment');
  const [paymentOption, setPaymentOption] = useState('full');
  const [receiptId, setReceiptId] = useState(existingReceipt ? existingReceipt.transaction_id : '');
  
  // SAFE DATA EXTRACTION (Handles null 'stop')
  const routeNo = existingReceipt ? existingReceipt.route_no : (stop ? stop.route : '');
  const stopName = existingReceipt ? existingReceipt.stop_name : (stop ? stop.name : '');
  const studentName = existingReceipt ? existingReceipt.student_name : (user?.full_name || 'Student');
  
  // Calculate Amount
  const amount = existingReceipt 
      ? existingReceipt.amount 
      : (stop ? (paymentOption === 'full' ? stop.fee : stop.fee / 2) : 0);

  const payType = existingReceipt ? existingReceipt.payment_type : paymentOption;
  const date = existingReceipt ? new Date(existingReceipt.date).toLocaleDateString() : new Date().toLocaleDateString();

  const totalAmount = stop ? stop.fee : 0;

  // SAFETY CHECK: If we are not in receipt mode, and stop is missing, show error
  if (!existingReceipt && !stop) {
      return (
          <div className="h-screen flex items-center justify-center bg-gray-50">
              <div className="bg-white p-8 rounded-xl shadow text-center">
                  <h2 className="text-xl font-bold text-red-600">Error Loading Bus Data</h2>
                  <button onClick={onHome} className="mt-4 bg-slate-900 text-white px-4 py-2 rounded">Back to Home</button>
              </div>
          </div>
      );
  }

  // SAFETY CHECK: Check availability ONLY if we have a valid stop object
  if (!existingReceipt && stop && stop.available <= 0) {
      return (
          <div className="h-screen flex flex-col items-center justify-center bg-gray-50 p-6">
              <div className="bg-white p-8 rounded-2xl shadow-xl text-center">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 text-red-600"><X size={32}/></div>
                  <h1 className="text-2xl font-bold text-gray-900 mb-2">Booking Failed</h1>
                  <p className="text-gray-500 mb-6">Sorry, this bus is completely booked.</p>
                  <button onClick={onHome} className="bg-slate-900 text-white px-6 py-3 rounded-xl font-bold">Back to Home</button>
              </div>
          </div>
      )
  }

  const handlePayment = async (e) => {
    e.preventDefault();
    if (!studentName.trim()) { alert("User Error: No Name Found"); return; }
    
    const txnId = "TXN-" + Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000);
    setReceiptId(txnId);
    
    try {
        await fetch(PAYMENT_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                transaction_id: txnId, 
                student_id: user.username, 
                student_name: studentName, 
                route_no: stop.route, 
                amount: amount, 
                payment_type: paymentOption,
                stop_name: stop.name
            })
        });
        
        if (onPaymentSuccess) {
            onPaymentSuccess(); 
        }
        
        setPaymentMode('receipt');
    } catch (err) { alert("Payment Error"); }
  };

  if (paymentMode === 'receipt') {
    return (
      <div className="absolute inset-0 z-[3000] bg-gray-50 flex flex-col font-sans h-full">
        <div className="bg-white p-4 shadow-sm border-b border-gray-200 flex justify-between items-center print:hidden">
          <button onClick={onBack} className="flex items-center gap-2 text-slate-600 font-medium hover:text-slate-900"><ArrowLeft size={18} /> Back</button>
          <button onClick={() => window.print()} className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-lg font-bold text-sm hover:bg-slate-800"><Printer size={16} /> Print</button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
            <div id="printable-receipt" className="border border-gray-300 shadow-xl p-8 max-w-xl mx-auto bg-white rounded-none print:shadow-none print:border-2 print:border-black print:w-full print:max-w-none">
                <div className="text-center border-b-2 border-slate-800 pb-6 mb-8"><h1 className="text-3xl font-extrabold uppercase tracking-widest text-slate-900">MEC Transit</h1><p className="text-sm text-slate-500 uppercase tracking-widest mt-1">Official Fee Receipt</p></div>
                <div className="grid grid-cols-2 gap-8 text-sm mb-8"><div><p className="text-xs text-slate-400 uppercase font-bold mb-1">Receipt ID</p><p className="font-mono font-bold text-lg text-slate-800">{receiptId}</p></div><div className="text-right"><p className="text-xs text-slate-400 uppercase font-bold mb-1">Date</p><p className="font-bold text-lg text-slate-800">{date}</p></div></div>
                <div className="space-y-4 mb-8"><div className="flex justify-between border-b border-dashed border-gray-200 pb-2"><span className="text-slate-500">Student Name</span><span className="font-bold text-slate-900 capitalize">{studentName}</span></div><div className="flex justify-between border-b border-dashed border-gray-200 pb-2"><span className="text-slate-500">Bus Route</span><span className="font-bold text-slate-900">No {routeNo}</span></div><div className="flex justify-between border-b border-dashed border-gray-200 pb-2"><span className="text-slate-500">Boarding Point</span><span className="font-bold text-slate-900">{stopName}</span></div><div className="flex justify-between border-b border-dashed border-gray-200 pb-2"><span className="text-slate-500">Payment Type</span><span className="font-bold text-slate-900">{payType === 'full' ? 'Full Payment' : 'Partial Payment'}</span></div></div>
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 flex justify-between items-center mb-8 print:bg-gray-100 print:border-gray-300"><span className="font-bold text-slate-600">Total Paid</span><span className="font-extrabold text-2xl text-slate-900">₹{Number(amount).toLocaleString()}</span></div>
                <div className="text-center"><div className="inline-flex items-center gap-2 text-emerald-600 font-bold border-2 border-emerald-600 px-4 py-2 rounded uppercase text-sm print:border-black print:text-black"><CheckCircle size={16} /> Payment Successful</div></div>
            </div>
        </div>
      </div>
    );
  }
  
  const driverName = stop ? (stop.driver_name || 'N/A') : 'N/A';
  const driverPhone = stop ? (stop.driver_phone || 'N/A') : 'N/A';
  const adminName = stop ? (stop.admin_name || 'N/A') : 'N/A';
  const adminPhone = stop ? (stop.admin_phone || 'N/A') : 'N/A';

  return (
    <div className="absolute inset-0 z-[3000] bg-gray-50 flex flex-col font-sans h-full">
        <div className="bg-white p-4 shadow-sm border-b border-gray-200 flex items-center gap-4">
            <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-slate-600"><ArrowLeft size={20} /></button>
            <h1 className="font-bold text-lg text-slate-800">MEC Payment Gateway</h1>
        </div>
        <div className="flex-1 overflow-y-auto p-4 md:p-6">
            <form onSubmit={handlePayment} className="max-w-lg mx-auto space-y-6">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="p-4 flex justify-between items-center cursor-pointer hover:bg-gray-50 transition-colors"><div className="flex items-center gap-3"><div className="bg-blue-100 p-2 rounded-lg text-blue-600"><Bus size={20}/></div><div><h3 className="font-bold text-slate-800">Bus Route No {stop.route}</h3><p className="text-xs text-slate-500">Payment Process</p></div></div></div>
                    <div className="bg-slate-50 p-4 border-t border-gray-100 text-sm space-y-3">
                        <div className="flex justify-between"><span className="text-slate-500">Boarding Point:</span><span className="font-medium text-slate-800">{stop.name}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Bus Driver:</span><span className="font-medium text-slate-800 font-mono">{driverName} ({driverPhone})</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Coordinator:</span><span className="font-medium text-slate-800 font-mono">{adminName} ({adminPhone})</span></div>
                    </div>
                </div>
                
                <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2"><User size={14}/> Paying Student</h3>
                    <p className="font-bold text-xl text-slate-900">{studentName}</p>
                    <p className="text-sm text-slate-500">User ID: {user?.username || 'N/A'}</p>
                </div>
                <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2"><CreditCard size={14}/> Payment Options</h3>
                    <div className="space-y-3">
                        <label className={`flex items-center justify-between p-4 border rounded-xl cursor-pointer transition-all ${paymentOption === 'full' ? 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500' : 'border-gray-200 hover:border-gray-300'}`}><div className="flex items-center gap-3"><input type="radio" name="payment" className="accent-emerald-600 w-5 h-5" checked={paymentOption === 'full'} onChange={() => setPaymentOption('full')}/><div><span className="block font-bold text-slate-800">Full Payment</span><span className="text-xs text-slate-500">Complete annual fee</span></div></div><span className="font-bold text-emerald-700">₹{totalAmount.toLocaleString()}</span></label>
                        <label className={`flex items-center justify-between p-4 border rounded-xl cursor-pointer transition-all ${paymentOption === 'partial' ? 'border-amber-500 bg-amber-50 ring-1 ring-amber-500' : 'border-gray-200 hover:border-gray-300'}`}><div className="flex items-center gap-3"><input type="radio" name="payment" className="accent-amber-600 w-5 h-5" checked={paymentOption === 'partial'} onChange={() => setPaymentOption('partial')}/><div><span className="block font-bold text-slate-800">Partial Payment</span><span className="text-xs text-slate-500">Term 1 (50%)</span></div></div><span className="font-bold text-amber-700">₹{(totalAmount / 2).toLocaleString()}</span></label>
                    </div>
                </div>
                <div className="pt-4"><div className="flex justify-between items-center mb-6 px-2"><span className="text-slate-500 font-medium">Total Payable Amount</span><span className="text-3xl font-extrabold text-slate-900">₹{amount.toLocaleString()}</span></div><button type="submit" className="w-full bg-slate-900 text-white py-4 rounded-xl font-bold text-lg shadow-lg hover:bg-slate-800 transition-all flex items-center justify-center gap-2">PAY NOW <IndianRupee size={18} /></button></div>
            </form>
        </div>
    </div>
  );
};

const BusDetailsView = ({ onBack, onPaymentRequest, busStops }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStopForPage, setSelectedStopForPage] = useState(null);
  const stopsByRoute = useMemo(() => {
    const grouped = {};
    busStops.forEach(stop => {
      if (!grouped[stop.route]) grouped[stop.route] = [];
      grouped[stop.route].push(stop);
    });
    let sortedKeys = Object.keys(grouped).sort((a, b) => parseInt(a) - parseInt(b));
    let routesArray = sortedKeys.map(key => ({ 
        route: key, 
        stops: grouped[key].sort((a, b) => (a.fee || 0) - (b.fee || 0)), // SAFE SORT
        available: grouped[key][0]?.available || 0,
        capacity: grouped[key][0]?.capacity || 40
    }));
    if (searchQuery) {
        const lowerQuery = searchQuery.toLowerCase();
        routesArray = routesArray.filter(item => item.route.includes(lowerQuery) || item.stops.some(s => s.name.toLowerCase().includes(lowerQuery)));
    }
    return routesArray;
  }, [searchQuery, busStops]);
  if (selectedStopForPage) return <StopDetailsPage stop={selectedStopForPage} busStops={busStops} onBack={() => setSelectedStopForPage(null)} onPayment={(stop) => onPaymentRequest(stop)} />;
  return (
    <div className="w-full h-screen bg-slate-50 flex flex-col">
      <div className="bg-white p-4 shadow-sm border-b border-gray-200 sticky top-0 z-20 flex-none"><div className="flex items-center gap-4 mb-4"><button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><ArrowLeft size={24} className="text-slate-600"/></button><div><h1 className="font-bold text-2xl text-slate-800">Bus Routes & Fees</h1><p className="text-sm text-slate-500">Academic Year 2023-2024</p></div></div><div className="relative"><input type="text" placeholder="Search by Bus No or Stop..." className="w-full pl-12 pr-4 py-3 bg-slate-100 border-transparent focus:bg-white border focus:border-emerald-500 rounded-xl outline-none transition-all text-lg" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} /><Search className="absolute left-4 top-3.5 text-slate-400" size={20} /></div></div>
      <div className="flex-1 overflow-y-auto p-4 space-y-8">
        {stopsByRoute.map(({ route, stops, available, capacity }) => (
            <div key={route} className="bg-white rounded-2xl shadow-md border border-gray-200 overflow-hidden">
                <div className="bg-slate-900 text-white p-6 flex justify-between items-center">
                    <div>
                        <h2 className="font-bold text-3xl text-emerald-400">Route {route}</h2>
                        <span className={`text-xs font-bold px-2 py-1 rounded ${available > 0 ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'}`}>
                            {available > 0 ? `${available} Seats Left` : 'FULL'}
                        </span>
                    </div>
                    <div className="text-right text-sm"><div className="flex items-center justify-end gap-2"><Phone size={14}/> Driver: <span className="font-mono">{stops[0]?.driver_name}</span></div></div>
                </div>
                <div className="overflow-x-auto"><table className="w-full text-left"><thead className="bg-slate-50 text-slate-500 font-bold border-b border-gray-100 text-sm uppercase"><tr><th className="p-4 pl-6">Stop</th><th className="p-4 text-right">Fee</th><th className="p-4 text-center">Action</th></tr></thead><tbody className="divide-y divide-gray-100 text-lg">{stops.map((stop, idx) => (<tr key={idx} className="hover:bg-blue-50 transition-colors group cursor-pointer" onClick={() => setSelectedStopForPage(stop)}><td className="p-4 pl-6 font-medium text-slate-700">{stop.name}</td><td className="p-4 text-right text-emerald-700 font-bold">₹{(stop.fee || 0).toLocaleString()}</td><td className="p-4 text-center"><button className="p-2 bg-slate-100 rounded-full text-slate-400 hover:bg-blue-100 hover:text-blue-600 transition-colors"><MapIcon size={20} /></button></td></tr>))}</tbody></table></div>
            </div>
        ))}
      </div>
    </div>
  );
};

// --- NEW COMPONENT: STUDENT HISTORY ---
const StudentHistoryPage = ({ user, onBack, onViewReceipt }) => {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const res = await fetch(`${PAYMENT_API_URL}?student_id=${user.username}`);
                const data = await res.json();
                if (data.success) setHistory(data.data);
            } catch (err) { console.error("Failed to load history", err); } 
            finally { setLoading(false); }
        };
        fetchHistory();
    }, [user.username]);

    return (
        <div className="h-screen bg-slate-50 flex flex-col">
            <div className="bg-white border-b border-gray-200 p-4 flex items-center gap-4 shadow-sm flex-none z-20">
                <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full text-slate-600"><ArrowLeft size={20} /></button>
                <h1 className="font-bold text-xl text-slate-800">Transaction History</h1>
            </div>
            <div className="flex-1 overflow-y-auto p-4 md:p-8">
                <div className="max-w-4xl mx-auto">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-12 text-slate-400"><Loader2 className="animate-spin mb-2" size={32} /><p>Loading records...</p></div>
                    ) : history.length === 0 ? (
                        <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-gray-300">
                            <div className="bg-gray-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-gray-400"><FileText size={32} /></div>
                            <h3 className="font-bold text-lg text-slate-700">No Transactions Found</h3>
                            <p className="text-slate-500">You haven't made any payments yet.</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {history.map((txn, index) => (
                                <div key={index} className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:shadow-md transition-shadow">
                                    <div className="flex items-start gap-4">
                                        <div className="bg-emerald-100 p-3 rounded-full text-emerald-600"><CheckCircle size={24} /></div>
                                        <div>
                                            <h3 className="font-bold text-slate-800 text-lg">{txn.payment_type === 'full' ? 'Annual Fee Payment' : 'Partial Fee Payment'}</h3>
                                            <p className="text-xs font-mono text-slate-500 mt-1">TXN ID: {txn.transaction_id}</p>
                                            <div className="flex gap-2 mt-1">
                                                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-bold">Route {txn.route_no}</span>
                                                <span className="text-xs text-slate-500 flex items-center">{txn.stop_name}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex flex-col items-end gap-2 mt-2 md:mt-0">
                                        <div className="text-2xl font-extrabold text-slate-900">₹{parseInt(txn.amount).toLocaleString()}</div>
                                        <div className="flex gap-2">
                                            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider bg-slate-100 px-2 py-1 rounded">{txn.date ? new Date(txn.date).toLocaleDateString() : 'Recent'}</span>
                                            <button onClick={() => onViewReceipt(txn)} className="text-xs font-bold text-white uppercase tracking-wider bg-slate-900 hover:bg-slate-700 px-3 py-1 rounded flex items-center gap-1 transition"><Eye size={12}/> Receipt</button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// --- UPDATED: StudentMapSystem (ADDED REFRESH LOGIC) ---
const StudentMapSystem = ({ onBack, initialData, busStops, user, onRefresh }) => {
  const [selectedStop, setSelectedStop] = useState(initialData?.stop || null);
  const [activeRouteId, setActiveRouteId] = useState(initialData?.routeId || null); 
  const [isMapReady, setIsMapReady] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  useEffect(() => { setTimeout(() => setIsMapReady(true), 500); }, []);
  useEffect(() => { if (initialData?.stop) { setSelectedStop(initialData.stop); setActiveRouteId(initialData.routeId); } }, [initialData]);

  const filteredStops = useMemo(() => { if (!searchQuery) return []; const lowerQuery = searchQuery.toLowerCase(); return busStops.filter(s => s.route === lowerQuery || s.name.toLowerCase().includes(lowerQuery)); }, [searchQuery, busStops]);
  const uniqueRoutes = useMemo(() => { return [...new Set(busStops.map(s => s.route))].sort((a,b) => parseInt(a) - parseInt(b)); }, [busStops]);

  // --- COLLISION SPREADER / JITTER (Prevents overlapping markers) ---
  const processedMarkers = useMemo(() => {
     let markersToDisplay = activeRouteId ? busStops.filter(stop => stop.route === activeRouteId) : busStops;
     const positionCounts = {}; 

     return markersToDisplay.map(stop => {
         const lat = parseFloat(stop.lat);
         const lng = parseFloat(stop.lng);
         
         // DEFENSIVE CHECK: Skip bad data to prevent map crash
         if(isNaN(lat) || isNaN(lng)) return null;

         const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
         if (!positionCounts[key]) positionCounts[key] = 0;
         
         const offset = positionCounts[key] * 0.0003; 
         positionCounts[key]++;
         
         return {
             ...stop,
             displayLat: lat + offset,
             displayLng: lng + offset 
         };
     }).filter(Boolean); // Filter out nulls
  }, [activeRouteId, busStops]);

  const handleMarkerClick = (stop) => { setSelectedStop(stop); setActiveRouteId(stop.route); setIsSidebarOpen(true); };
  const handleMapClick = () => { setSelectedStop(null); setActiveRouteId(null); };

  if (showPayment && selectedStop) return <GatewayPage stop={selectedStop} user={user} onBack={() => setShowPayment(false)} onHome={onBack} onPaymentSuccess={onRefresh} />;

  return (
    <div className="w-full h-screen relative flex flex-col">
      <div className="absolute top-0 left-0 right-0 z-[1000] p-4 pointer-events-none flex flex-col gap-2 items-center">
        <div className="flex w-full max-w-lg items-center gap-2 pointer-events-auto justify-center">
             <button onClick={onBack} className="bg-slate-900 text-white p-3 rounded-full shadow-lg hover:bg-slate-800 transition"><ArrowLeft size={20}/></button>
             <div className="relative flex-1"><input type="text" placeholder="Search Stop or Bus No..." className="w-full pl-10 pr-4 py-3 bg-white rounded-full shadow-lg text-slate-800 outline-none focus:ring-2 focus:ring-blue-500" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} /><Search className="absolute left-3.5 top-3.5 text-slate-400" size={18}/></div>
             <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="bg-white text-slate-700 p-3 rounded-full shadow-lg hover:bg-gray-100 transition relative"><Info size={20}/></button>
        </div>
        {filteredStops.length > 0 && (<div className="bg-white rounded-xl shadow-xl max-w-sm w-full max-h-60 overflow-y-auto pointer-events-auto">{filteredStops.map(stop => (<div key={stop.id} onClick={() => { setSelectedStop(stop); setActiveRouteId(stop.route); setSearchQuery(''); setIsSidebarOpen(true); }} className="p-3 hover:bg-blue-50 cursor-pointer border-b border-gray-50 flex justify-between items-center"><span className="font-bold text-slate-700">{stop.name}</span><span className="text-xs bg-slate-200 px-2 py-1 rounded">R-{stop.route}</span></div>))}</div>)}
      </div>

      {isSidebarOpen && (
          // --- COMPACT FLOATING SIDEBAR ---
          <div className="absolute top-20 right-4 w-52 max-h-[50vh] bg-white shadow-2xl z-[2000] flex flex-col rounded-xl overflow-hidden animate-in slide-in-from-right duration-300">
              <div className="p-3 border-b border-gray-100 flex justify-between items-center bg-slate-50"><h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">Bus Routes</h3><button onClick={() => setIsSidebarOpen(false)} className="p-1 hover:bg-slate-200 rounded-full"><X size={16}/></button></div>
              <div className="flex-1 overflow-y-auto p-2"><div className="grid grid-cols-1 gap-1"><button onClick={() => { setActiveRouteId(null); }} className={`p-2 rounded-lg text-left font-bold text-xs transition ${activeRouteId === null ? 'bg-slate-800 text-white' : 'bg-white hover:bg-slate-50 text-slate-600 border border-gray-100'}`}>Show All</button>{uniqueRoutes.map(route => (<button key={route} onClick={() => { setActiveRouteId(route); }} className={`p-2 rounded-lg text-left font-bold text-xs transition flex items-center justify-between ${activeRouteId === route ? 'bg-blue-600 text-white shadow-md' : 'bg-white hover:bg-blue-50 text-slate-700 border border-gray-100'}`}><span>Route {route}</span><div className="w-2 h-2 rounded-full" style={{backgroundColor: BUS_COLORS[route] || BUS_COLORS.default}}></div></button>))}</div></div>
          </div>
      )}

      <div className="absolute inset-0 z-0 bg-gray-200">
        {!isMapReady ? (<div className="w-full h-full flex flex-col items-center justify-center text-gray-400"><Loader2 className="animate-spin mb-2" size={32} /><p className="font-bold text-sm uppercase tracking-widest">Loading Map...</p></div>) : (
          <MapContainer center={selectedStop ? [selectedStop.lat, selectedStop.lng] : COLLEGE_COORDS} zoom={selectedStop ? 14 : 11} control={false} style={{ width: '100%', height: '100%' }}>
            <TileLayer attribution='© OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <MapClickHandler onMapClick={handleMapClick} />
            <RouteLines activeRoute={activeRouteId} busStops={busStops} />
            <Marker position={COLLEGE_COORDS} icon={createBusIcon('#1e293b')}><Popup>MEC College</Popup></Marker>
            {processedMarkers.map(stop => {
                const isSelected = selectedStop && selectedStop.id === stop.id;
                const showLabel = !!activeRouteId; 
                return (
                    <Marker 
                        key={stop.id} 
                        position={[stop.displayLat, stop.displayLng]} 
                        icon={isSelected ? createBusIcon('#000000') : createBusIcon(BUS_COLORS[stop.route])} 
                        eventHandlers={{ click: () => handleMarkerClick(stop) }}
                    >
                      <Tooltip key={`${stop.id}-${showLabel ? 'perm' : 'hover'}`} direction="top" offset={[0, -45]} opacity={1} permanent={showLabel}>
                          <span className={`${isSelected ? 'bg-black text-white' : 'bg-white text-slate-700'} font-bold text-xs px-2 py-1 rounded shadow`}>{stop.name}</span>
                      </Tooltip>
                    </Marker>
                );
            })}
            {selectedStop && <MapUpdater center={[selectedStop.lat, selectedStop.lng]} />}
          </MapContainer>
        )}
      </div>
      {selectedStop && (
        // --- COMPACT BOTTOM SHEET ---
        <div className="absolute bottom-0 left-0 right-0 z-[1000] flex justify-center pointer-events-none">
            <div className="w-full max-w-md bg-white rounded-t-3xl shadow-2xl p-4 pointer-events-auto max-h-[35vh] overflow-y-auto">
                <div className="flex justify-between items-start mb-3">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">{selectedStop.name}</h2>
                        <div className="flex items-center gap-2 mt-1">
                            <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded text-xs font-bold uppercase">Bus {selectedStop.route}</span>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded ${selectedStop.available > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{selectedStop.available > 0 ? `${selectedStop.available} Seats Left` : 'FULL'}</span>
                        </div>
                    </div>
                    <button onClick={() => setSelectedStop(null)} className="p-2 bg-gray-100 rounded-full text-gray-500"><ChevronDown size={20} /></button>
                </div>
                <button 
                    onClick={() => setShowPayment(true)} 
                    disabled={selectedStop.available <= 0}
                    className={`w-full py-3 rounded-xl font-bold text-md shadow-lg transition-colors ${selectedStop.available > 0 ? 'bg-slate-900 text-white hover:bg-slate-800' : 'bg-gray-300 text-gray-500 cursor-not-allowed'}`}
                >
                    {selectedStop.available > 0 ? 'Select Bus' : 'Full'}
                </button>
            </div>
        </div>
      )}
    </div>
  );
};

const StudentDashboard = ({ onLogout, user }) => {
  const [view, setView] = useState('home'); 
  const [mapState, setMapState] = useState({ routeId: null, stop: null });
  const [busStops, setBusStops] = useState([]); 
  const [isLoading, setIsLoading] = useState(true);
  const [paymentStop, setPaymentStop] = useState(null); 
  const [receiptData, setReceiptData] = useState(null);

  const fetchData = async () => {
    setIsLoading(true);
    try {
        const response = await fetch(API_BASE_URL);
        const result = await response.json();
        if (result.success && result.data.length > 0) {
            setBusStops(result.data.sort((a, b) => parseInt(a.route) - parseInt(b.route)));
        } else { setBusStops(INITIAL_STOPS); }
    } catch (error) { console.error(error); setBusStops(INITIAL_STOPS); } 
    finally { setIsLoading(false); }
  };
  useEffect(() => { fetchData(); }, []);
  const handlePaymentRequest = (stop) => { setPaymentStop(stop); setView('payment'); };
  const handleViewReceipt = (txn) => { setReceiptData(txn); setView('receipt_view'); };

  // --- NEW: Add the history view case here ---
  if (view === 'history') return <StudentHistoryPage user={user} onBack={() => setView('home')} onViewReceipt={handleViewReceipt} />;
  
  // --- UPDATED: PASS fetchData to GatewayPage to trigger refresh ---
  if (view === 'payment' && paymentStop) 
    return <GatewayPage stop={paymentStop} user={user} onBack={() => setView('details')} onHome={() => setView('home')} onPaymentSuccess={fetchData} />;
  
  // --- NEW: Receipt Viewer Mode ---
  if (view === 'receipt_view' && receiptData)
    return <GatewayPage stop={null} user={user} onBack={() => setView('history')} onHome={() => setView('home')} existingReceipt={receiptData} />;

  // --- UPDATED: Pass fetchData to Map to refresh data after payment
  if (view === 'map') return <StudentMapSystem onBack={() => setView('home')} initialData={mapState} busStops={busStops} user={user} onRefresh={fetchData} />;
  
  if (view === 'details') return <BusDetailsView onBack={() => setView('home')} onPaymentRequest={handlePaymentRequest} busStops={busStops} />;
  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-slate-50"><Loader2 className="animate-spin mr-2 text-blue-600" size={32} /></div>;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <div className="bg-white border-b border-gray-200 p-4 flex justify-between items-center sticky top-0 z-20 flex-none"><div className="flex items-center gap-2"><div className="bg-slate-900 p-1.5 rounded-lg text-white"><Bus size={20}/></div><span className="font-bold text-lg text-slate-800 tracking-tight">MEC Transit</span></div><button onClick={onLogout} className="flex items-center gap-2 text-slate-500 hover:text-red-500 text-sm font-medium bg-slate-100 hover:bg-red-50 px-3 py-2 rounded-lg"><LogOut size={16}/> Logout</button></div>
      <div className="flex-1 overflow-y-auto p-4 md:p-6"><div className="max-w-2xl mx-auto space-y-6"><div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"><div className="bg-gradient-to-r from-slate-800 to-slate-900 p-6 text-white relative"><div className="absolute top-4 right-4 bg-white/10 p-2 rounded-lg"><User size={20} className="text-emerald-400"/></div><h2 className="text-2xl font-bold mb-1">Student Profile</h2><p className="text-slate-400 text-sm">Welcome back, {user?.full_name || 'User'}!</p></div><div className="p-6 grid grid-cols-2 gap-6"><div className="col-span-2 sm:col-span-1"><label className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-1 block">User ID</label><p className="font-bold text-slate-800 flex items-center gap-2"><Hash size={16} className="text-blue-500"/> {user?.username}</p></div><div className="col-span-2 sm:col-span-1"><label className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-1 block">Assigned Bus</label><p className="font-bold text-slate-800 flex items-center gap-2"><Bus size={16} className="text-purple-500"/> {user?.assigned_route ? `Route ${user.assigned_route}` : 'Not Assigned'}</p></div></div></div>
        <div className="grid grid-cols-1 gap-4">
            
            {/* Existing Button 1 */}
            <button onClick={() => setView('details')} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex items-center gap-4 hover:border-emerald-500 hover:shadow-md transition-all group text-left">
                <div className="bg-emerald-100 p-4 rounded-full text-emerald-600 group-hover:scale-110 transition-transform"><FileText size={28}/></div>
                <div><h3 className="font-bold text-lg text-slate-800 group-hover:text-emerald-700 transition-colors">Bus Routes & Details</h3><p className="text-sm text-slate-500 mt-1">View complete fee structure, stops, and contacts</p></div>
                <ChevronDown className="ml-auto text-slate-300 -rotate-90" />
            </button>
            
            {/* Existing Button 2 */}
            <button onClick={() => setView('map')} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex items-center gap-4 hover:border-blue-500 hover:shadow-md transition-all group text-left">
                <div className="bg-blue-100 p-4 rounded-full text-blue-600 group-hover:scale-110 transition-transform"><MapIcon size={28}/></div>
                <div><h3 className="font-bold text-lg text-slate-800 group-hover:text-blue-700 transition-colors">View Routes on Map</h3><p className="text-sm text-slate-500 mt-1">Interactive stop selection</p></div>
                <ChevronDown className="ml-auto text-slate-300 -rotate-90" />
            </button>

            {/* --- NEW BUTTON: Transaction History --- */}
            <button onClick={() => setView('history')} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex items-center gap-4 hover:border-purple-500 hover:shadow-md transition-all group text-left">
                <div className="bg-purple-100 p-4 rounded-full text-purple-600 group-hover:scale-110 transition-transform">
                    {/* Note: Ensure 'History' is imported from lucide-react */}
                    <History size={28}/> 
                </div>
                <div>
                    <h3 className="font-bold text-lg text-slate-800 group-hover:text-purple-700 transition-colors">Payment History</h3>
                    <p className="text-sm text-slate-500 mt-1">View past transactions and receipts</p>
                </div>
                <ChevronDown className="ml-auto text-slate-300 -rotate-90" />
            </button>

        </div></div></div>
    </div>
  );
};

// --- 10. ADMIN & ACCOUNTANT MANAGERS (UPDATED) ---
const AdminAccountantManager = ({ onBack }) => {
    const [staff, setStaff] = useState([]);
    const [formData, setFormData] = useState({ username: '', password: '', full_name: '', phone: '' });
    const [isLoading, setIsLoading] = useState(false);
    
    const fetchStaff = async () => { try { const res = await fetch(STAFF_API_URL); const data = await res.json(); if (data.success) setStaff(data.data); } catch (err) { console.error(err); } };
    useEffect(() => { fetchStaff(); }, []);
    
    const handleAdd = async (e) => { e.preventDefault(); setIsLoading(true); try { const res = await fetch(STAFF_API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create', ...formData }) }); const result = await res.json(); if (result.success) { alert("Accountant Added!"); setFormData({ username: '', password: '', full_name: '', phone: '' }); fetchStaff(); } else { alert("Error: " + result.message); } } catch (err) { alert("Network Error"); } setIsLoading(false); };
    const handleDelete = async (id) => { if(!window.confirm("Delete this accountant?")) return; await fetch(STAFF_API_URL, { method: 'POST', body: JSON.stringify({ action: 'delete', id }) }); fetchStaff(); };
    
    // --- ADDED: PASSWORD RESET FUNCTION ---
    const handleResetPassword = async (id, name) => { 
        const p = prompt(`Enter New Password for ${name}:`); 
        if (!p) return; 
        try {
            const res = await fetch(STAFF_API_URL, { method: 'POST', body: JSON.stringify({ action: 'reset_password', id, new_password: p }) }); 
            const data = await res.json();
            if(data.success) alert("Password Reset Successfully");
            else alert("Failed to reset");
        } catch(e) { alert("Network Error"); }
    };

    return (
        <div className="h-screen bg-slate-50 flex flex-col">
            <div className="bg-white border-b border-gray-200 p-4 flex items-center gap-4 shadow-sm flex-none z-20"><button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full text-slate-600"><ArrowLeft size={20}/></button><h1 className="font-bold text-xl text-slate-800">Manage Accountants</h1></div>
            <div className="flex-1 overflow-y-auto p-4 md:p-8"><div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8"><div className="lg:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-gray-200 h-fit"><h2 className="font-bold text-lg mb-4 flex items-center gap-2"><Plus size={20} className="text-purple-500"/> Add Accountant</h2><form onSubmit={handleAdd} className="space-y-3"><div><label className="text-xs font-bold text-slate-500">Username</label><input required className="w-full p-2 border rounded" value={formData.username} onChange={e=>setFormData({...formData, username: e.target.value})} /></div><div><label className="text-xs font-bold text-slate-500">Password</label><input required className="w-full p-2 border rounded" value={formData.password} onChange={e=>setFormData({...formData, password: e.target.value})} /></div><div><label className="text-xs font-bold text-slate-500">Name</label><input required className="w-full p-2 border rounded" value={formData.full_name} onChange={e=>setFormData({...formData, full_name: e.target.value})} /></div><div><label className="text-xs font-bold text-slate-500">Phone</label><input className="w-full p-2 border rounded" value={formData.phone} onChange={e=>setFormData({...formData, phone: e.target.value})} /></div><button disabled={isLoading} className="w-full bg-slate-900 text-white py-3 rounded-lg font-bold mt-2 hover:bg-slate-800">{isLoading ? 'Saving...' : 'Create Account'}</button></form></div><div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden"><div className="p-4 border-b border-gray-100 bg-slate-50 font-bold text-slate-700">Accountant Staff ({staff.length})</div><table className="w-full text-sm text-left"><thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b"><tr><th className="px-6 py-3">ID</th><th className="px-6 py-3">Name</th><th className="px-6 py-3">Action</th></tr></thead><tbody className="divide-y divide-gray-100">{staff.map(s => (<tr key={s.id} className="hover:bg-slate-50"><td className="px-6 py-4 font-bold">{s.username}</td><td className="px-6 py-4">{s.full_name}<br/><span className="text-xs text-slate-400">{s.phone}</span></td><td className="px-6 py-4 flex gap-2"><button onClick={()=>handleResetPassword(s.id, s.full_name)} className="text-amber-500 hover:bg-amber-50 p-2 rounded" title="Reset Password"><Key size={16}/></button><button onClick={()=>handleDelete(s.id)} className="text-red-500 hover:bg-red-50 p-2 rounded" title="Delete Account"><Trash2 size={16}/></button></td></tr>))}</tbody></table></div></div></div>
        </div>
    );
};

const AccountantDashboard = ({ onLogout }) => {
    const [payments, setPayments] = useState([]);
    const [totalRevenue, setTotalRevenue] = useState(0);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('');
    
    const fetchPayments = async () => { 
        try { 
            const res = await fetch(PAYMENT_API_URL); 
            const data = await res.json(); 
            if (data.success) { 
                setPayments(data.data); 
                setTotalRevenue(data.total_collected); 
            } 
        } catch (err) { console.error("Error", err); } 
        finally { setLoading(false); } 
    };
    
    useEffect(() => { fetchPayments(); }, []);
    
    const handleDeletePayment = async (id) => {
        if (!window.confirm("Are you sure you want to delete this transaction log? This action cannot be undone.")) return;
        try {
            const res = await fetch(PAYMENT_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'delete', id: id })
            });
            const result = await res.json();
            if (result.success) {
                alert("Transaction deleted successfully.");
                fetchPayments(); // Refresh list
            } else {
                alert("Failed to delete.");
            }
        } catch (e) { alert("Network Error"); }
    };

    const handleDownloadCSV = () => {
        const headers = ["Transaction ID", "Date", "Student Name", "Student ID", "Route", "Amount", "Type"];
        const rows = payments.map(p => [
            p.transaction_id,
            new Date(p.date).toLocaleDateString(),
            p.student_name,
            p.student_id,
            p.route_no,
            p.amount,
            p.payment_type
        ]);
        
        let csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(e => e.join(','))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "transaction_logs.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const filteredPayments = payments.filter(p => p.student_name.toLowerCase().includes(filter.toLowerCase()) || p.student_id.toLowerCase().includes(filter.toLowerCase()));
    
    return (
        <div className="h-screen bg-slate-50 flex flex-col overflow-hidden">
            <div className="bg-white border-b border-gray-200 p-4 flex justify-between items-center flex-none z-20 shadow-sm">
                <div className="flex items-center gap-2">
                    <div className="bg-teal-600 p-1.5 rounded-lg text-white"><Wallet size={20}/></div>
                    <span className="font-bold text-lg text-slate-800 tracking-tight">Financial Dashboard</span>
                </div>
                <button onClick={onLogout} className="flex items-center gap-2 text-slate-500 hover:text-red-500 transition-colors text-sm font-medium bg-slate-100 hover:bg-red-50 px-3 py-2 rounded-lg"><LogOut size={16}/> Logout</button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 md:p-8">
                <div className="max-w-6xl mx-auto space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex flex-col justify-center">
                            <span className="text-slate-500 text-sm font-bold uppercase tracking-wider">Total Revenue</span>
                            <span className="text-4xl font-extrabold text-teal-600 mt-1">₹{Number(totalRevenue).toLocaleString()}</span>
                        </div>
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex flex-col justify-center">
                            <span className="text-slate-500 text-sm font-bold uppercase tracking-wider">Total Transactions</span>
                            <span className="text-4xl font-extrabold text-slate-800 mt-1">{payments.length}</span>
                        </div>
                        <div className="flex flex-col justify-center gap-3">
                             <button onClick={handleDownloadCSV} className="bg-slate-900 hover:bg-slate-800 text-white py-4 rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 transition">
                                 <Download size={20}/> Download Report
                             </button>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                        <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <h2 className="font-bold text-xl text-slate-800">Recent Transactions</h2>
                            <div className="relative">
                                <input type="text" placeholder="Search student or ID..." className="pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-teal-500 outline-none w-full md:w-64" value={filter} onChange={(e) => setFilter(e.target.value)} />
                                <Search className="absolute left-3 top-2.5 text-gray-400" size={16}/>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-slate-50 text-slate-500 font-bold border-b border-gray-100 uppercase text-xs">
                                    <tr>
                                        <th className="px-6 py-4">Date</th>
                                        <th className="px-6 py-4">Transaction ID</th>
                                        <th className="px-6 py-4">Student</th>
                                        <th className="px-6 py-4">Route</th>
                                        <th className="px-6 py-4 text-right">Amount</th>
                                        <th className="px-6 py-4 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? (<tr><td colSpan="6" className="p-8 text-center text-gray-400">Loading records...</td></tr>) : filteredPayments.length === 0 ? (<tr><td colSpan="6" className="p-8 text-center text-gray-400">No transactions found.</td></tr>) : (filteredPayments.map((p, i) => (
                                        <tr key={i} className="hover:bg-slate-50 group">
                                            <td className="px-6 py-4 text-slate-500 font-mono text-xs">{new Date(p.date).toLocaleDateString()}</td>
                                            <td className="px-6 py-4 font-mono font-bold text-slate-700">{p.transaction_id}</td>
                                            <td className="px-6 py-4"><div className="font-bold text-slate-900">{p.student_name}</div><div className="text-xs text-slate-400">{p.student_id}</div></td>
                                            <td className="px-6 py-4"><span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs font-bold">Bus {p.route_no}</span></td>
                                            <td className="px-6 py-4 text-right font-bold text-teal-600">₹{Number(p.amount).toLocaleString()}</td>
                                            <td className="px-6 py-4 text-center flex justify-center gap-2 opacity-100">
                                                <button onClick={() => handleDeletePayment(p.id)} className="text-red-400 hover:text-red-600 hover:bg-red-50 p-2 rounded transition" title="Delete Log"><Trash2 size={16}/></button>
                                            </td>
                                        </tr>
                                    )))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const AdminBusManager = ({ onLogout }) => {
    const [busStops, setBusStops] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [view, setView] = useState('dashboard'); 
    const [showStudentManager, setShowStudentManager] = useState(false);
    const [activeManager, setActiveManager] = useState(null);

    const [routeIdInput, setRouteIdInput] = useState(''); 
    const [routeNameInput, setRouteNameInput] = useState(''); 
    const [currentRouteStops, setCurrentRouteStops] = useState([]); 
    const [routeDetails, setRouteDetails] = useState({ driverName: '', driverPhone: '', adminName: '', adminPhone: '' });
    const [newStopData, setNewStopData] = useState({ name: '', coords: '', fee: '' });
    const [message, setMessage] = useState('');

    const fetchData = async () => { setIsLoading(true); try { const response = await fetch(API_BASE_URL); const result = await response.json(); if (result.success && result.data) { setBusStops(result.data); } else { setBusStops(INITIAL_STOPS); } } catch (error) { console.error("API Error:", error); setBusStops(INITIAL_STOPS); } finally { setIsLoading(false); } };
    useEffect(() => { fetchData(); }, []);

    const parseCoordinates = (input) => { const parts = input.replace(/[()]/g, '').split(','); if (parts.length !== 2) return null; const lat = parseFloat(parts[0].trim()); const lng = parseFloat(parts[1].trim()); if (isNaN(lat) || isNaN(lng)) return null; return { lat, lng }; };
    const handleAddStopToRoute = (e) => { e.preventDefault(); setMessage(''); if (!newStopData.name || !newStopData.coords || !newStopData.fee) { alert("Please fill in all stop details."); return; } const coords = parseCoordinates(newStopData.coords); if (!coords) { alert("Invalid Coordinates. Use format: 8.555, 76.888"); return; } const newStop = { id: `temp-${Date.now()}`, route: routeIdInput, name: newStopData.name.trim(), lat: coords.lat, lng: coords.lng, fee: parseInt(newStopData.fee) }; setCurrentRouteStops(prev => [...prev, newStop]); setNewStopData({ name: '', coords: '', fee: '' }); };
    const startEditRoute = (routeId) => { const stops = busStops.filter(s => s.route === routeId); const sorted = stops.sort((a,b) => a.fee - b.fee); setCurrentRouteStops(sorted); setRouteIdInput(routeId); if (sorted.length > 0) { setRouteNameInput(sorted[0].destination || 'Existing Route'); setRouteDetails({ driverName: sorted[0].driver_name || '', driverPhone: sorted[0].driver_phone || '', adminName: sorted[0].admin_name || '', adminPhone: sorted[0].admin_phone || '' }); } setView('builder-edit'); };
    const handleSaveRoute = async (e) => { e.preventDefault(); if (currentRouteStops.length === 0) { alert("Please add at least one stop."); return; } if (!routeIdInput) { alert("Please enter a Bus Number."); return; } setMessage('Saving route data to database...'); const fullPayload = { route_no: routeIdInput, destination: routeNameInput, driver_name: routeDetails.driverName, driver_phone: routeDetails.driverPhone, admin_name: routeDetails.adminName, admin_phone: routeDetails.adminPhone, stops: currentRouteStops }; try { const response = await fetch(API_BASE_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fullPayload) }); const result = await response.json(); if (result.success) { alert(`Route ${routeIdInput} updated successfully!`); setCurrentRouteStops([]); setRouteDetails({ driverName: '', driverPhone: '', adminName: '', adminPhone: '' }); setRouteIdInput(''); setRouteNameInput(''); fetchData(); setView('dashboard'); } else { alert("Failed to save: " + result.message); } } catch (e) { alert("Network Error saving route."); console.error(e); } };
    const handleDeleteStop = (id) => { setCurrentRouteStops(prev => prev.filter((stop) => stop.id !== id)); };

    if (activeManager === 'students') return <AdminStudentManager onBack={() => setActiveManager(null)} />;
    if (activeManager === 'accountants') return <AdminAccountantManager onBack={() => setActiveManager(null)} />;
    if (activeManager === 'seats') return <AdminSeatManager onBack={() => setActiveManager(null)} />;

    if (view === 'builder-new' || view === 'builder-edit') {
        return (
            <div className="h-screen bg-slate-50 flex flex-col overflow-hidden">
                <div className="bg-white border-b border-gray-200 p-4 flex justify-between items-center flex-none z-20 shadow-sm">
                    <div className="flex items-center gap-3"><button onClick={() => setView(view === 'builder-new' ? 'add-routes-menu' : 'select-edit')} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><ArrowLeft size={20} className="text-slate-600"/></button><div><span className="font-bold text-lg text-slate-800 block leading-tight">{view === 'builder-new' ? 'Create New Route' : 'Edit Route'}</span><span className="text-xs text-slate-500">{view === 'builder-new' ? 'Define stops sequentially' : `Modifying Bus ${routeIdInput}`}</span></div></div>
                    <button onClick={onLogout} className="flex items-center gap-2 text-slate-500 hover:text-red-500 transition-colors text-sm font-medium bg-slate-100 hover:bg-red-50 px-3 py-2 rounded-lg"><LogOut size={16}/> Logout</button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-20"> 
                    {message && <div className="p-3 mb-4 rounded-xl font-medium bg-blue-100 text-blue-700">{message}</div>}
                    <div className="max-w-7xl mx-auto w-full grid grid-cols-1 xl:grid-cols-3 gap-6">
                        <div className="space-y-6 xl:col-span-1">
                            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 space-y-4">
                                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2"><Bus size={16}/> Route Metadata</h2>
                                <div><label className="text-xs font-bold text-slate-500">Bus Number / Route ID</label><input type="text" className="w-full p-2 border rounded-md bg-slate-50 font-bold mt-1 focus:ring-2 focus:ring-blue-500" placeholder="e.g. 55" value={routeIdInput} onChange={e => setRouteIdInput(e.target.value)} disabled={view === 'builder-edit'} /></div>
                                <div><label className="text-xs font-bold text-slate-500">Destination Name</label><input type="text" className="w-full p-2 border rounded-md bg-slate-50 font-bold mt-1 focus:ring-2 focus:ring-blue-500" placeholder="e.g. North Paravur" value={routeNameInput} onChange={e => setRouteNameInput(e.target.value)} /></div>
                                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gray-100"><div className="col-span-2"><label className="text-xs font-bold text-slate-500">Driver Name</label><input type="text" className="w-full p-2 border rounded text-sm" placeholder="Name" value={routeDetails.driverName} onChange={e => setRouteDetails({...routeDetails, driverName: e.target.value})} /></div><div className="col-span-2"><label className="text-xs font-bold text-slate-500">Driver Phone</label><input type="text" className="w-full p-2 border rounded text-sm" placeholder="Phone" value={routeDetails.driverPhone} onChange={e => setRouteDetails({...routeDetails, driverPhone: e.target.value})} /></div><div className="col-span-2"><label className="text-xs font-bold text-slate-500">Admin Phone</label><input type="text" className="w-full p-2 border rounded text-sm" placeholder="Phone" value={routeDetails.adminPhone} onChange={e => setRouteDetails({...routeDetails, adminPhone: e.target.value})} /></div></div>
                            </div>
                            <div className="bg-white rounded-xl shadow-md border-t-4 border-emerald-500 p-5 space-y-4"><h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><MapPin size={20} className="text-emerald-600"/> Add New Stop</h2><div className="space-y-3"><div><label className="text-xs font-bold text-slate-500">Stop Name</label><input type="text" required className="w-full p-2 border rounded focus:ring-2 focus:ring-emerald-500 mt-1" placeholder="e.g. Junction" value={newStopData.name} onChange={e => setNewStopData({...newStopData, name: e.target.value})} /></div><div><label className="text-xs font-bold text-slate-500 flex justify-between"><span>Coordinates (Lat, Lng)</span><a href="https://www.google.com/maps" target="_blank" rel="noreferrer" className="text-blue-500 hover:underline flex items-center gap-1">Open Maps <ExternalLink size={10}/></a></label><input type="text" required className="w-full p-2 border rounded focus:ring-2 focus:ring-emerald-500 mt-1 font-mono text-sm" placeholder="Paste: 8.55, 76.88" value={newStopData.coords} onChange={e => setNewStopData({...newStopData, coords: e.target.value})} /></div><div><label className="text-xs font-bold text-slate-500">Fee (₹)</label><input type="number" required className="w-full p-2 border rounded focus:ring-2 focus:ring-emerald-500 mt-1" placeholder="25000" value={newStopData.fee} onChange={e => setNewStopData({...newStopData, fee: e.target.value})} /></div><button onClick={handleAddStopToRoute} className="w-full bg-slate-900 text-white py-3 rounded-lg font-bold hover:bg-slate-800 transition flex items-center justify-center gap-2"><Plus size={18}/> Add Stop</button></div></div>
                        </div>
                        <div className="xl:col-span-2 space-y-6">
                            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-1 h-80 relative overflow-hidden">{currentRouteStops.length > 0 ? (<MapContainer center={[currentRouteStops[0].lat, currentRouteStops[0].lng]} zoom={11} style={{ width: '100%', height: '100%' }}><TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><RouteLines activeRoute={routeIdInput} busStops={currentRouteStops} />{currentRouteStops.map((stop, i) => (<Marker key={i} position={[stop.lat, stop.lng]} icon={createBusIcon(BUS_COLORS['default'])}><Tooltip direction="top" offset={[0, -40]} opacity={1} permanent><span className="font-bold text-xs">{stop.name}</span></Tooltip></Marker>))}</MapContainer>) : (<div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-slate-100 rounded-lg border-2 border-dashed border-slate-200"><MapIcon size={40} className="mb-2 opacity-20"/><p>Map preview updates as you add stops.</p></div>)}</div>
                            <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden flex flex-col"><div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50"><h3 className="font-bold text-slate-800">Route Staging Area</h3><span className="bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded-full font-bold">{currentRouteStops.length} Stops Pending</span></div><div className="overflow-y-auto max-h-80">{currentRouteStops.length === 0 ? (<div className="p-8 text-center text-slate-400"><p>No stops added yet.</p></div>) : (<table className="w-full text-sm text-left"><thead className="text-xs text-slate-500 uppercase bg-slate-50 sticky top-0"><tr><th className="px-6 py-3">#</th><th className="px-6 py-3">Stop Name</th><th className="px-6 py-3">Coords</th><th className="px-6 py-3 text-right">Fee</th><th className="px-6 py-3 text-center">Action</th></tr></thead><tbody className="divide-y divide-gray-100">{currentRouteStops.map((stop, index) => (<tr key={index} className="bg-white hover:bg-slate-50"><td className="px-6 py-4 font-bold text-slate-500">{index + 1}</td><td className="px-6 py-4 font-medium text-slate-900">{stop.name}</td><td className="px-6 py-4 text-slate-500 font-mono text-xs">{stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}</td><td className="px-6 py-4 text-right text-emerald-600 font-bold">₹{stop.fee.toLocaleString()}</td><td className="px-6 py-4 text-center"><button onClick={() => handleDeleteStop(stop.id)} className="text-red-500 hover:text-red-700 bg-red-50 p-1.5 rounded-md transition"><Trash2 size={16}/></button></td></tr>))}</tbody></table>)}</div><div className="p-4 border-t border-gray-200 bg-slate-50"><button onClick={handleSaveRoute} disabled={currentRouteStops.length === 0} className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"><Save size={20}/> SAVE ROUTE & PUBLISH</button></div></div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }
    
    if (view === 'select-edit') {
        const routes = [...new Set(busStops.map(s => s.route))].sort((a,b) => parseInt(a) - parseInt(b));
        return (
            <div className="h-screen bg-slate-50 flex flex-col overflow-hidden">
                <div className="bg-white border-b border-gray-200 p-4 flex justify-between items-center flex-none z-20 shadow-sm">
                    <div className="flex items-center gap-2"><button onClick={() => setView('add-routes-menu')} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><ArrowLeft size={20} className="text-slate-600"/></button><span className="font-bold text-lg text-slate-800 tracking-tight">Select Route to Edit</span></div>
                    <button onClick={onLogout} className="flex items-center gap-2 text-slate-500 hover:text-red-500 transition-colors text-sm font-medium bg-slate-100 hover:bg-red-50 px-3 py-2 rounded-lg"><LogOut size={16}/> Logout</button>
                </div>
                <div className="flex-1 overflow-y-auto p-8"><div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{routes.map(routeId => (<div key={routeId} onClick={() => startEditRoute(routeId)} className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 cursor-pointer hover:shadow-md hover:border-blue-400 transition-all flex flex-col items-center gap-3"><div className="w-16 h-16 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-2xl font-bold">{routeId}</div><h3 className="font-bold text-lg text-slate-800">Route {routeId}</h3><p className="text-sm text-slate-500">{busStops.filter(s => s.route === routeId).length} Stops</p><button className="mt-2 w-full py-2 bg-slate-100 text-slate-700 font-bold text-sm rounded-lg">Edit Route</button></div>))}</div></div>
            </div>
        );
    }
    
    if (view === 'add-routes-menu') {
        return (
             <div className="h-screen bg-slate-50 flex flex-col overflow-hidden">
                <div className="bg-white border-b border-gray-200 p-4 flex justify-between items-center flex-none z-20 shadow-sm">
                    <div className="flex items-center gap-2"><button onClick={() => setView('dashboard')} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><ArrowLeft size={20} className="text-slate-600"/></button><span className="font-bold text-lg text-slate-800 tracking-tight">Add Buses and Routes</span></div>
                     <button onClick={onLogout} className="flex items-center gap-2 text-slate-500 hover:text-red-500 transition-colors text-sm font-medium bg-slate-100 hover:bg-red-50 px-3 py-2 rounded-lg"><LogOut size={16}/> Logout</button>
                </div>
                <div className="flex-1 overflow-y-auto p-8 flex items-center justify-center">
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl w-full">
                         <div onClick={() => setView('select-edit')} className="bg-white p-8 rounded-2xl shadow-md hover:shadow-xl transition-all cursor-pointer border border-gray-200 flex flex-col items-center text-center gap-4 group"><div className="bg-blue-100 p-6 rounded-full text-blue-600 group-hover:scale-110 transition-transform"><Edit size={48}/></div><h2 className="text-2xl font-bold text-slate-800">Edit Existing Routes</h2><p className="text-slate-500">Modify stops, fees, or details for routes already in the system.</p></div>
                         <div onClick={() => { setRouteIdInput(''); setRouteNameInput(''); setCurrentRouteStops([]); setRouteDetails({driverName:'', driverPhone:'', adminName:'', adminPhone:''}); setView('builder-new'); }} className="bg-white p-8 rounded-2xl shadow-md hover:shadow-xl transition-all cursor-pointer border border-gray-200 flex flex-col items-center text-center gap-4 group"><div className="bg-emerald-100 p-6 rounded-full text-emerald-600 group-hover:scale-110 transition-transform"><Plus size={48}/></div><h2 className="text-2xl font-bold text-slate-800">Add New Routes</h2><p className="text-slate-500">Build a new bus route from scratch by adding stops sequentially.</p></div>
                     </div>
                </div>
             </div>
        )
    }

    return (
        <div className="h-screen bg-slate-50 flex flex-col overflow-hidden">
            <div className="bg-white border-b border-gray-200 p-4 flex justify-between items-center flex-none z-20 shadow-sm">
                <div className="flex items-center gap-2"><span className="font-bold text-lg text-slate-800 tracking-tight">Admin Dashboard</span></div>
                <button onClick={onLogout} className="flex items-center gap-2 text-slate-500 hover:text-red-500 transition-colors text-sm font-medium bg-slate-100 hover:bg-red-50 px-3 py-2 rounded-lg"><LogOut size={16}/> Logout</button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 md:p-12 pb-20">
                <div className="max-w-5xl mx-auto w-full space-y-8">
                    <div className="flex justify-between items-end">
                        <div><h1 className="text-3xl font-extrabold text-slate-900">Fleet Management</h1><p className="text-slate-500 mt-1">Manage routes, stops, and personnel</p></div>
                        <div className="flex gap-4">
                            <button onClick={() => setActiveManager('seats')} className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg flex items-center gap-2 transition"><Armchair size={20}/> Manage Seats</button>
                            <button onClick={() => setActiveManager('accountants')} className="bg-teal-600 hover:bg-teal-700 text-white px-6 py-3 rounded-xl font-bold shadow-lg flex items-center gap-2 transition"><Users size={20}/> Accountants</button>
                            <button onClick={() => setActiveManager('students')} className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-xl font-bold shadow-lg flex items-center gap-2 transition"><User size={20}/> Students</button>
                            <button onClick={() => setView('add-routes-menu')} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-bold shadow-lg flex items-center gap-2 transition"><Plus size={20}/> Buses</button>
                        </div>
                    </div>
                     <div className="grid grid-cols-1 gap-6">{busStops.length === 0 ? (<div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-300"><p className="text-slate-400">No routes found. Click "Add/Edit Buses" to get started.</p></div>) : (<div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6"><h2 className="font-bold text-lg mb-4">System Overview</h2><p className="text-slate-500">Total Stops: {busStops.length}</p><p className="text-slate-500">Total Routes: {new Set(busStops.map(s=>s.route)).size}</p></div>)}</div>
                </div>
            </div>
        </div>
    );
};

// --- 11. LOGIN PAGE ---
const LoginPage = ({ onLogin }) => {
  const [role, setRole] = useState('student');
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!id || !password) { alert("Please enter both ID and Password"); return; }
    try {
        const response = await fetch(LOGIN_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: id, password: password })
        });
        const result = await response.json();
        if (result.success) {
            // FIX: Convert database role to lowercase to prevent "White Screen" if DB returns "Student" vs "student"
            const dbRole = result.user.role.toLowerCase();
            if (dbRole !== role) { 
                alert(`Error: This account is registered as '${result.user.role}', but you selected '${role}'.`); 
                return; 
            }
            // Pass lowercase role to App state
            onLogin(dbRole, result.user.username, { ...result.user, role: dbRole }); 
        } else { alert("Login Failed: " + result.message); }
    } catch (error) { console.error("Login Error", error); alert("Cannot connect to server."); }
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
            <div className="bg-slate-900 p-8 text-center"><div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 rounded-full mb-4"><Bus size={32} className="text-emerald-400" /></div><h1 className="text-3xl font-bold text-white mb-2">MEC Transit</h1><p className="text-slate-400 text-sm">Secure Login Portal</p></div>
            <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div><label className="block text-sm font-bold text-slate-600 mb-2 uppercase tracking-wide">Login As</label><div className="relative"><select value={role} onChange={(e) => setRole(e.target.value)} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl appearance-none outline-none focus:ring-2 focus:ring-emerald-500 font-medium text-slate-700"><option value="student">Student</option><option value="accountant">Accountant</option><option value="admin">Administrator</option></select><ChevronDown className="absolute right-3 top-3.5 text-slate-400 pointer-events-none" size={18}/></div></div>
                <div><label className="block text-sm font-bold text-slate-600 mb-2 uppercase tracking-wide">User ID</label><div className="relative"><User className="absolute left-3 top-3.5 text-slate-400" size={18} /><input type="text" placeholder="Enter your ID" className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" value={id} onChange={(e) => setId(e.target.value)}/></div></div>
                <div><label className="block text-sm font-bold text-slate-600 mb-2 uppercase tracking-wide">Password</label><div className="relative"><Lock className="absolute left-3 top-3.5 text-slate-400" size={18} /><input type="password" placeholder="Enter your password" className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" value={password} onChange={(e) => setPassword(e.target.value)}/></div></div>
                <button type="submit" className="w-full bg-emerald-600 text-white py-3.5 rounded-xl font-bold shadow-lg hover:bg-emerald-700 active:scale-[0.99] transition-all">LOGIN</button>
            </form>
        </div>
    </div>
  );
};

// --- 12. APP ---
export default function App() {
  const [user, setUser] = useState(null); 
  const handleLogin = (role, id, fullUserData) => { setUser(fullUserData); };
  const handleLogout = () => { setUser(null); };

  if (!user) return <LoginPage onLogin={handleLogin} />;
  // Force lowercase comparison here just in case
  if (user.role.toLowerCase() === 'student') return <StudentDashboard onLogout={handleLogout} user={user} />;
  if (user.role.toLowerCase() === 'admin') return <AdminBusManager onLogout={handleLogout} />; 
  if (user.role.toLowerCase() === 'accountant') return <AccountantDashboard onLogout={handleLogout} />;
  return null;
}