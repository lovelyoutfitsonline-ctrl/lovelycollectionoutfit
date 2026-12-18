import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import '../api_config.dart';

class BannerManagementScreen extends StatefulWidget {
  const BannerManagementScreen({super.key});

  @override
  State<BannerManagementScreen> createState() => _BannerManagementScreenState();
}

class _BannerManagementScreenState extends State<BannerManagementScreen> {
  final ImagePicker _picker = ImagePicker();
  List<dynamic> _banners = [];
  bool _isLoading = true;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _fetchBanners();
  }

  Future<void> _fetchBanners() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final response = await http
          .get(Uri.parse('${ApiConfig.baseUrl}/api/banners?all=true'))
          .timeout(const Duration(seconds: 25));

      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        if (mounted) {
          setState(() {
            _banners = data;
            _isLoading = false;
          });
        }
      } else {
        if (mounted) {
          setState(() {
            _errorMessage = 'Failed to load banners (${response.statusCode})';
            _isLoading = false;
          });
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = 'Unable to connect to server. Please try again.';
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _deleteBanner(String id) async {
    final bool? confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => Dialog(
        backgroundColor: Colors.transparent,
        elevation: 0,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(26),
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
            child: Container(
              padding: const EdgeInsets.all(22),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.78),
                borderRadius: BorderRadius.circular(26),
                border: Border.all(color: Colors.white.withValues(alpha: 0.9), width: 1.5),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Remove Banner',
                    style: GoogleFonts.outfit(
                      fontSize: 19,
                      fontWeight: FontWeight.w700,
                      color: const Color(0xFF0F172A),
                    ),
                  ),
                  const SizedBox(height: 10),
                  const Text(
                    'Are you sure you want to remove this banner from the customer page?',
                    style: TextStyle(fontSize: 14, color: Colors.black87),
                  ),
                  const SizedBox(height: 20),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      TextButton(
                        onPressed: () => Navigator.pop(ctx, false),
                        child: const Text('Cancel'),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton(
                        onPressed: () => Navigator.pop(ctx, true),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.red[600],
                          foregroundColor: Colors.white,
                          elevation: 0,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                        ),
                        child: const Text('Remove'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );

    if (confirmed != true) return;

    try {
      final response = await http
          .delete(Uri.parse('${ApiConfig.baseUrl}/api/banners/$id'))
          .timeout(const Duration(seconds: 20));

      if (response.statusCode == 200) {
        await _fetchBanners();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Banner removed from customer page'),
              backgroundColor: Colors.green,
            ),
          );
        }
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Failed to remove banner'),
              backgroundColor: Colors.red,
            ),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Network error while removing banner'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  Future<void> _toggleBannerActive(Map<String, dynamic> banner) async {
    final String id = banner['_id']?.toString() ?? '';
    final bool currentActive = banner['active'] != false;
    final bool nextActive = !currentActive;

    try {
      final response = await http
          .put(
            Uri.parse('${ApiConfig.baseUrl}/api/banners/$id'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'active': nextActive}),
          )
          .timeout(const Duration(seconds: 20));

      if (response.statusCode == 200) {
        await _fetchBanners();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(nextActive ? 'Banner is now visible to customers' : 'Banner hidden from customers'),
              backgroundColor: nextActive ? Colors.green : Colors.orange[700],
            ),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Failed to update banner visibility'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  void _openBannerEditor({Map<String, dynamic>? existingBanner}) {
    final bool isEditing = existingBanner != null;
    final TextEditingController titleController = TextEditingController(
      text: isEditing ? (existingBanner['title']?.toString() ?? '') : '',
    );
    Uint8List? pickedImageBytes;
    String? pickedFileName;
    String? pickedMimeType;
    bool isSaving = false;
    String? formError;

    String formatBytes(int bytes) {
      if (bytes < 1024) return '$bytes B';
      if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
      return '${(bytes / (1024 * 1024)).toStringAsFixed(2)} MB';
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            Future<void> pickImage() async {
              try {
                final XFile? picked = await _picker.pickImage(
                  source: ImageSource.gallery,
                  maxWidth: 1600,
                  imageQuality: 84,
                );
                if (picked != null) {
                  final Uint8List bytes = await picked.readAsBytes();
                  final String lowerName = picked.name.toLowerCase();
                  final String mime = lowerName.endsWith('.png')
                      ? 'image/png'
                      : lowerName.endsWith('.webp')
                          ? 'image/webp'
                          : 'image/jpeg';
                  setModalState(() {
                    pickedImageBytes = bytes;
                    pickedFileName = picked.name;
                    pickedMimeType = mime;
                    formError = null;
                  });
                }
              } catch (e) {
                setModalState(() {
                  formError = 'Could not pick image. Please try again.';
                });
              }
            }

            Future<void> saveBanner() async {
              if (!isEditing && pickedImageBytes == null) {
                setModalState(() {
                  formError = 'Please select a banner image first.';
                });
                return;
              }

              setModalState(() {
                isSaving = true;
                formError = null;
              });

              try {
                String finalImage = isEditing ? (existingBanner['image']?.toString() ?? '') : '';
                String? finalMediaId = isEditing ? existingBanner['mediaId']?.toString() : null;

                // Upload banner file to backend cloud storage (Google Drive BANNERS folder) — never store binary in MongoDB
                if (pickedImageBytes != null) {
                  final uploadUri = Uri.parse('${ApiConfig.baseUrl}/api/upload');
                  final uploadReq = http.MultipartRequest('POST', uploadUri);
                  uploadReq.fields['mediaType'] = 'banner';
                  uploadReq.files.add(
                    http.MultipartFile.fromBytes(
                      'image',
                      pickedImageBytes!,
                      filename: pickedFileName ?? 'banner.jpg',
                    ),
                  );

                  final streamedRes = await uploadReq.send().timeout(const Duration(seconds: 40));
                  final uploadRes = await http.Response.fromStream(streamedRes);

                  if (uploadRes.statusCode == 200 || uploadRes.statusCode == 201) {
                    final uploadData = jsonDecode(uploadRes.body);
                    finalImage = (uploadData['mediaUrl'] ?? uploadData['imageUrl'] ?? '').toString();
                    if (uploadData['mediaId'] != null) {
                      finalMediaId = uploadData['mediaId'].toString();
                    } else if (uploadData['media'] is Map && uploadData['media']['_id'] != null) {
                      finalMediaId = uploadData['media']['_id'].toString();
                    }
                  } else {
                    String errDetail = 'Banner upload failed (${uploadRes.statusCode})';
                    try {
                      final parsed = jsonDecode(uploadRes.body);
                      if (parsed is Map && parsed['message'] != null) {
                        errDetail = parsed['message'].toString();
                      }
                    } catch (_) {}
                    setModalState(() {
                      isSaving = false;
                      formError = errDetail;
                    });
                    return;
                  }
                }

                final Map<String, dynamic> payload = {
                  'title': titleController.text.trim().isEmpty
                      ? 'Store Banner'
                      : titleController.text.trim(),
                  'image': finalImage,
                  if (finalMediaId != null) 'mediaId': finalMediaId,
                  'active': isEditing ? (existingBanner['active'] != false) : true,
                };

                final Uri uri = isEditing
                    ? Uri.parse('${ApiConfig.baseUrl}/api/banners/${existingBanner['_id']}')
                    : Uri.parse('${ApiConfig.baseUrl}/api/banners');

                final response = isEditing
                    ? await http
                        .put(
                          uri,
                          headers: {'Content-Type': 'application/json'},
                          body: jsonEncode(payload),
                        )
                        .timeout(const Duration(seconds: 30))
                    : await http
                        .post(
                          uri,
                          headers: {'Content-Type': 'application/json'},
                          body: jsonEncode(payload),
                        )
                        .timeout(const Duration(seconds: 30));

                if (response.statusCode == 200 || response.statusCode == 201) {
                  if (sheetContext.mounted) {
                    Navigator.pop(sheetContext);
                  }
                  await _fetchBanners();
                  if (mounted) {
                    ScaffoldMessenger.of(this.context).showSnackBar(
                      SnackBar(
                        content: Text(isEditing ? 'Banner updated!' : 'New banner added!'),
                        backgroundColor: Colors.green,
                      ),
                    );
                  }
                } else {
                  setModalState(() {
                    isSaving = false;
                    formError = 'Server error (${response.statusCode}). Please try again.';
                  });
                }
              } catch (e) {
                setModalState(() {
                  isSaving = false;
                  formError = 'Failed to save banner. Check your internet connection.';
                });
              }
            }

            return ClipRRect(
              borderRadius: const BorderRadius.vertical(top: Radius.circular(30)),
              child: BackdropFilter(
                filter: ImageFilter.blur(sigmaX: 24, sigmaY: 24),
                child: Container(
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.78),
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(30)),
                    border: Border(
                      top: BorderSide(color: Colors.white.withValues(alpha: 0.9), width: 1.5),
                    ),
                  ),
                  padding: EdgeInsets.only(
                    left: 20,
                    right: 20,
                    top: 14,
                    bottom: MediaQuery.of(context).viewInsets.bottom + 24,
                  ),
                  child: SingleChildScrollView(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Center(
                          child: Container(
                            width: 44,
                            height: 4,
                            decoration: BoxDecoration(
                              color: Colors.black26,
                              borderRadius: BorderRadius.circular(10),
                            ),
                          ),
                        ),
                        const SizedBox(height: 14),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              isEditing ? 'Change Banner' : 'Add Banner',
                              style: GoogleFonts.outfit(
                                fontSize: 20,
                                fontWeight: FontWeight.w700,
                                color: const Color(0xFF0F172A),
                              ),
                            ),
                            IconButton(
                              onPressed: () => Navigator.pop(sheetContext),
                              icon: const Icon(Icons.close, color: Colors.black54),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        GestureDetector(
                          onTap: isSaving ? null : pickImage,
                          child: Container(
                            width: double.infinity,
                            height: 185,
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.55),
                              borderRadius: BorderRadius.circular(22),
                              border: Border.all(
                                color: const Color(0xFF2563EB).withValues(alpha: 0.25),
                                width: 1.5,
                              ),
                            ),
                            clipBehavior: Clip.antiAlias,
                            child: pickedImageBytes != null
                                ? Stack(
                                    fit: StackFit.expand,
                                    children: [
                                      Image.memory(pickedImageBytes!, fit: BoxFit.cover),
                                      Positioned(
                                        left: 10,
                                        bottom: 10,
                                        child: _glassPill(
                                          dark: true,
                                          child: Text(
                                            '${pickedMimeType ?? 'image'} • ${formatBytes(pickedImageBytes!.length)}',
                                            style: const TextStyle(color: Colors.white, fontSize: 11),
                                          ),
                                        ),
                                      ),
                                      Positioned(
                                        right: 10,
                                        bottom: 10,
                                        child: _glassPill(
                                          child: const Row(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              Icon(Icons.edit, color: Colors.white, size: 14),
                                              SizedBox(width: 6),
                                              Text('Change Photo',
                                                  style: TextStyle(color: Colors.white, fontSize: 12)),
                                            ],
                                          ),
                                          dark: true,
                                        ),
                                      ),
                                    ],
                                  )
                                : isEditing && (existingBanner['image']?.toString().isNotEmpty ?? false)
                                    ? Stack(
                                        fit: StackFit.expand,
                                        children: [
                                          _buildBannerImage(existingBanner['image'].toString()),
                                          Positioned(
                                            right: 10,
                                            bottom: 10,
                                            child: _glassPill(
                                              child: const Row(
                                                mainAxisSize: MainAxisSize.min,
                                                children: [
                                                  Icon(Icons.photo_library_outlined,
                                                      color: Colors.white, size: 14),
                                                  SizedBox(width: 6),
                                                  Text('Replace Image',
                                                      style: TextStyle(color: Colors.white, fontSize: 12)),
                                                ],
                                              ),
                                              dark: true,
                                            ),
                                          ),
                                        ],
                                      )
                                    : Column(
                                        mainAxisAlignment: MainAxisAlignment.center,
                                        children: [
                                          Container(
                                            padding: const EdgeInsets.all(14),
                                            decoration: BoxDecoration(
                                              color: const Color(0xFF2563EB).withValues(alpha: 0.12),
                                              shape: BoxShape.circle,
                                            ),
                                            child: Icon(Icons.add_photo_alternate_outlined,
                                                color: Colors.blue[700], size: 32),
                                          ),
                                          const SizedBox(height: 10),
                                          Text(
                                            'Tap to pick banner photo',
                                            style: GoogleFonts.outfit(
                                              fontWeight: FontWeight.w600,
                                              fontSize: 14,
                                              color: const Color(0xFF1E293B),
                                            ),
                                          ),
                                        ],
                                      ),
                          ),
                        ),
                        const SizedBox(height: 14),
                        TextField(
                          controller: titleController,
                          decoration: InputDecoration(
                            labelText: 'Banner Name (Optional)',
                            filled: true,
                            fillColor: Colors.white.withValues(alpha: 0.65),
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(16),
                              borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.8)),
                            ),
                            enabledBorder: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(16),
                              borderSide: BorderSide(color: Colors.blueGrey.withValues(alpha: 0.2)),
                            ),
                          ),
                        ),
                        if (formError != null) ...[
                          const SizedBox(height: 10),
                          Text(
                            formError!,
                            style: const TextStyle(
                              color: Colors.red,
                              fontSize: 13,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                        const SizedBox(height: 18),
                        SizedBox(
                          width: double.infinity,
                          height: 52,
                          child: ElevatedButton(
                            onPressed: isSaving ? null : saveBanner,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFF2563EB),
                              foregroundColor: Colors.white,
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                              elevation: 0,
                            ),
                            child: isSaving
                                ? const SizedBox(
                                    width: 22,
                                    height: 22,
                                    child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5),
                                  )
                                : Text(
                                    isEditing ? 'Save Changes' : 'Add Banner',
                                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                                  ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            );
          },
        );
      },
    );
  }

  Widget _glassPill({required Widget child, bool dark = false}) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(20),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 12, sigmaY: 12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
          decoration: BoxDecoration(
            color: dark
                ? Colors.black.withValues(alpha: 0.45)
                : Colors.white.withValues(alpha: 0.65),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: Colors.white.withValues(alpha: dark ? 0.3 : 0.8),
              width: 1,
            ),
          ),
          child: child,
        ),
      ),
    );
  }

  Widget _buildBannerImage(String imageSource) {
    if (imageSource.startsWith('data:image')) {
      try {
        final int commaIdx = imageSource.indexOf(',');
        if (commaIdx != -1) {
          final Uint8List bytes = base64Decode(imageSource.substring(commaIdx + 1));
          return Image.memory(bytes, fit: BoxFit.cover);
        }
      } catch (_) {}
    }

    String resolvedUrl = imageSource;
    if (resolvedUrl.startsWith('/')) {
      resolvedUrl = '${ApiConfig.storefrontUrl}$resolvedUrl';
    } else {
      resolvedUrl = resolvedUrl
          .replaceAll('http://localhost:5000', ApiConfig.baseUrl)
          .replaceAll('http://127.0.0.1:5000', ApiConfig.baseUrl);
    }

    return Image.network(
      resolvedUrl,
      fit: BoxFit.cover,
      loadingBuilder: (context, child, loadingProgress) {
        if (loadingProgress == null) return child;
        return Container(
          color: const Color(0xFFF1F5F9),
          child: const Center(child: CircularProgressIndicator(strokeWidth: 2)),
        );
      },
      errorBuilder: (context, error, stackTrace) {
        return Container(
          color: const Color(0xFFF1F5F9),
          child: const Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.broken_image_outlined, size: 36, color: Colors.grey),
                SizedBox(height: 6),
                Text('Image unavailable', style: TextStyle(color: Colors.grey, fontSize: 12)),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [Color(0xFFE0F2FE), Color(0xFFF8FAFC), Color(0xFFEFF6FF)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: PreferredSize(
          preferredSize: const Size.fromHeight(64),
          child: ClipRRect(
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
              child: AppBar(
                backgroundColor: Colors.white.withValues(alpha: 0.55),
                elevation: 0,
                scrolledUnderElevation: 0,
                automaticallyImplyLeading: false,
                title: Text(
                  'Banners',
                  style: GoogleFonts.outfit(
                    color: const Color(0xFF0F172A),
                    fontWeight: FontWeight.w800,
                    fontSize: 22,
                  ),
                ),
                actions: [
                  Padding(
                    padding: const EdgeInsets.only(right: 12),
                    child: Center(
                      child: InkWell(
                        borderRadius: BorderRadius.circular(20),
                        onTap: () => _openBannerEditor(),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                          decoration: BoxDecoration(
                            color: const Color(0xFF2563EB).withValues(alpha: 0.9),
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color: Colors.white.withValues(alpha: 0.5),
                              width: 1,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFF2563EB).withValues(alpha: 0.28),
                                blurRadius: 10,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.add_photo_alternate_outlined, color: Colors.white, size: 17),
                              SizedBox(width: 6),
                              Text(
                                'Add Banner',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        body: RefreshIndicator(
          onRefresh: _fetchBanners,
          child: _isLoading
              ? const Center(child: CircularProgressIndicator())
              : _errorMessage != null
                  ? ListView(
                      padding: const EdgeInsets.all(24),
                      children: [
                        const SizedBox(height: 80),
                        const Icon(Icons.cloud_off_outlined, size: 56, color: Colors.grey),
                        const SizedBox(height: 16),
                        Text(
                          _errorMessage!,
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: Colors.black54, fontSize: 15),
                        ),
                        const SizedBox(height: 20),
                        Center(
                          child: ElevatedButton(
                            onPressed: _fetchBanners,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFF2563EB),
                              foregroundColor: Colors.white,
                            ),
                            child: const Text('Retry'),
                          ),
                        ),
                      ],
                    )
                  : _banners.isEmpty
                      ? ListView(
                          padding: const EdgeInsets.all(24),
                          children: [
                            const SizedBox(height: 90),
                            Center(
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(28),
                                child: BackdropFilter(
                                  filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
                                  child: Container(
                                    padding: const EdgeInsets.all(28),
                                    decoration: BoxDecoration(
                                      color: Colors.white.withValues(alpha: 0.55),
                                      borderRadius: BorderRadius.circular(28),
                                      border: Border.all(
                                        color: Colors.white.withValues(alpha: 0.8),
                                        width: 1.5,
                                      ),
                                    ),
                                    child: Column(
                                      children: [
                                        Icon(Icons.view_carousel_outlined,
                                            size: 46, color: Colors.blue[600]),
                                        const SizedBox(height: 14),
                                        Text(
                                          'No Banners Yet',
                                          style: GoogleFonts.outfit(
                                            fontSize: 19,
                                            fontWeight: FontWeight.w700,
                                            color: const Color(0xFF0F172A),
                                          ),
                                        ),
                                        const SizedBox(height: 16),
                                        ElevatedButton.icon(
                                          onPressed: () => _openBannerEditor(),
                                          icon: const Icon(Icons.add_photo_alternate_outlined),
                                          label: const Text('Add Banner'),
                                          style: ElevatedButton.styleFrom(
                                            backgroundColor: const Color(0xFF2563EB),
                                            foregroundColor: Colors.white,
                                            elevation: 0,
                                            shape: RoundedRectangleBorder(
                                              borderRadius: BorderRadius.circular(16),
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(16, 16, 16, 140),
                          itemCount: _banners.length,
                          itemBuilder: (context, index) {
                            final Map<String, dynamic> banner =
                                Map<String, dynamic>.from(_banners[index] as Map);
                            final String id = banner['_id']?.toString() ?? '';
                            final String title =
                                (banner['title']?.toString().trim().isNotEmpty ?? false)
                                    ? banner['title'].toString()
                                    : 'Banner ${index + 1}';
                            final String image = banner['image']?.toString() ?? '';
                            final bool isActive = banner['active'] != false;

                            return Container(
                              margin: const EdgeInsets.only(bottom: 16),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(24),
                                boxShadow: [
                                  BoxShadow(
                                    color: const Color(0xFF2563EB).withValues(alpha: 0.08),
                                    blurRadius: 18,
                                    offset: const Offset(0, 8),
                                  ),
                                ],
                              ),
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(24),
                                child: BackdropFilter(
                                  filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
                                  child: Container(
                                    decoration: BoxDecoration(
                                      color: Colors.white.withValues(alpha: 0.6),
                                      borderRadius: BorderRadius.circular(24),
                                      border: Border.all(
                                        color: Colors.white.withValues(alpha: 0.85),
                                        width: 1.5,
                                      ),
                                    ),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        SizedBox(
                                          width: double.infinity,
                                          height: 185,
                                          child: Stack(
                                            fit: StackFit.expand,
                                            children: [
                                              _buildBannerImage(image),
                                              Positioned(
                                                top: 12,
                                                left: 12,
                                                child: _glassPill(
                                                  dark: true,
                                                  child: Row(
                                                    mainAxisSize: MainAxisSize.min,
                                                    children: [
                                                      Container(
                                                        width: 7,
                                                        height: 7,
                                                        decoration: BoxDecoration(
                                                          color: isActive
                                                              ? const Color(0xFF4ADE80)
                                                              : Colors.grey[400],
                                                          shape: BoxShape.circle,
                                                        ),
                                                      ),
                                                      const SizedBox(width: 6),
                                                      Text(
                                                        isActive ? 'LIVE' : 'HIDDEN',
                                                        style: const TextStyle(
                                                          color: Colors.white,
                                                          fontSize: 11,
                                                          fontWeight: FontWeight.w800,
                                                          letterSpacing: 0.6,
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        Padding(
                                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                                          child: Row(
                                            children: [
                                              Expanded(
                                                child: Text(
                                                  title,
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: GoogleFonts.outfit(
                                                    fontSize: 15,
                                                    fontWeight: FontWeight.w700,
                                                    color: const Color(0xFF0F172A),
                                                  ),
                                                ),
                                              ),
                                              IconButton(
                                                tooltip: isActive ? 'Hide Banner' : 'Show Banner',
                                                onPressed: () => _toggleBannerActive(banner),
                                                icon: Icon(
                                                  isActive
                                                      ? Icons.visibility_outlined
                                                      : Icons.visibility_off_outlined,
                                                  color: isActive ? Colors.green[700] : Colors.grey,
                                                ),
                                              ),
                                              IconButton(
                                                tooltip: 'Change Banner',
                                                onPressed: () => _openBannerEditor(existingBanner: banner),
                                                icon: const Icon(Icons.edit_outlined,
                                                    color: Color(0xFF2563EB)),
                                              ),
                                              IconButton(
                                                tooltip: 'Remove Banner',
                                                onPressed: () => _deleteBanner(id),
                                                icon: Icon(Icons.delete_outline, color: Colors.red[600]),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
        ),
      ),
    );
  }
}
