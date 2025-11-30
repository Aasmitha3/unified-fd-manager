import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Wallet, TrendingUp, Clock, Plus } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface FixedDeposit {
  id: string;
  deposit_amount: number;
  tenure_months: number;
  interest_rate: number;
  maturity_date: string;
  maturity_amount: number;
  status: string;
  fd_number: string;
  banks: { name: string };
}

const Dashboard = () => {
  const navigate = useNavigate();
  const [fds, setFds] = useState<FixedDeposit[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalInvested, setTotalInvested] = useState(0);
  const [totalMaturity, setTotalMaturity] = useState(0);
  const [activeFDs, setActiveFDs] = useState(0);

  useEffect(() => {
    checkUser();
    fetchFDs();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/login");
    }
  };

  const fetchFDs = async () => {
    try {
      const { data, error } = await supabase
        .from("fixed_deposits")
        .select(`
          *,
          banks (name)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      setFds(data || []);
      
      // Calculate stats
      const invested = data?.reduce((sum, fd) => sum + Number(fd.deposit_amount), 0) || 0;
      const maturity = data?.reduce((sum, fd) => sum + Number(fd.maturity_amount), 0) || 0;
      const active = data?.filter(fd => fd.status === 'active').length || 0;
      
      setTotalInvested(invested);
      setTotalMaturity(maturity);
      setActiveFDs(active);
    } catch (error: any) {
      toast.error(error.message || "Failed to fetch FDs");
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-success text-success-foreground';
      case 'matured':
        return 'bg-info text-info-foreground';
      case 'closed':
        return 'bg-muted text-muted-foreground';
      default:
        return 'bg-secondary text-secondary-foreground';
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-4xl font-bold">My FD Portfolio</h1>
          <Button onClick={() => navigate("/open-fd")} size="lg">
            <Plus className="mr-2 h-5 w-5" />
            Open New FD
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Invested</CardTitle>
              <Wallet className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(totalInvested)}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Across {activeFDs} active FDs
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Expected Maturity</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(totalMaturity)}</div>
              <p className="text-xs text-success mt-1">
                +{formatCurrency(totalMaturity - totalInvested)} returns
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active FDs</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{activeFDs}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {fds.length - activeFDs} matured/closed
              </p>
            </CardContent>
          </Card>
        </div>

        {/* FDs Table */}
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>All Fixed Deposits</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading your FDs...</div>
            ) : fds.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground mb-4">No FDs found. Start by opening your first FD!</p>
                <Button onClick={() => navigate("/open-fd")}>
                  <Plus className="mr-2 h-4 w-4" />
                  Open New FD
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>FD Number</TableHead>
                    <TableHead>Bank</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Tenure</TableHead>
                    <TableHead>Interest</TableHead>
                    <TableHead>Maturity Date</TableHead>
                    <TableHead>Maturity Value</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fds.map((fd) => (
                    <TableRow key={fd.id}>
                      <TableCell className="font-medium">{fd.fd_number}</TableCell>
                      <TableCell>{fd.banks.name}</TableCell>
                      <TableCell>{formatCurrency(fd.deposit_amount)}</TableCell>
                      <TableCell>{fd.tenure_months} months</TableCell>
                      <TableCell>{fd.interest_rate}%</TableCell>
                      <TableCell>{formatDate(fd.maturity_date)}</TableCell>
                      <TableCell className="font-semibold">{formatCurrency(fd.maturity_amount)}</TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(fd.status)}>
                          {fd.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/fd/${fd.id}`)}
                        >
                          View Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
